"use client";

/**
 * Trip storage backed by Supabase.
 *
 * Trips are loaded once into an in-memory cache. Every action updates the
 * cache first, so the screen responds instantly, then writes to Supabase.
 * If a write fails, the cache is reloaded from Supabase and an error is shown.
 * Row Level Security (supabase/schema.sql) limits every query to the signed-in user.
 */
import { useSyncExternalStore } from "react";
import { createClient } from "@/utils/supabase/client";
import { buildGeneralTasks, buildPacking, buildTagPacking, buildTransportTasks, newId } from "./generate";
import { removeTripPhotoFiles } from "./photos";
import type {
  Expense,
  ExpenseCategory,
  ItineraryItem,
  Member,
  PackingCategory,
  PackingItem,
  Task,
  Transport,
  TransportMode,
  TravelType,
  Trip,
  TripTag,
} from "./types";

const supabase = createClient();

/** The trip owner's own member row, created with every trip. */
export const SELF_NAME = "Mình";

/* ---------- cache ---------- */

const listeners = new Set<() => void>();
let cache: Trip[] | null = null;
let loading = false;
let syncError: string | null = null;
/** False while supabase/003_expenses.sql has not been run, so the Chi phí tab can say so. */
let expensesReady = true;

function emit() {
  listeners.forEach((l) => l());
}

function setCache(trips: Trip[]) {
  cache = trips;
  emit();
}

/** Listen without loading (used by the error banner, which also shows on /login). */
function listen(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Listen and load trips on first use. */
function subscribe(listener: () => void) {
  const stop = listen(listener);
  if (cache === null && !loading) void load();
  return stop;
}

/* ---------- mapping between database rows and app types ---------- */

/** Postgres returns "2026-12-20T08:00:00"; the app uses "2026-12-20T08:00". */
const toLocalTime = (v: string | null) => (v ? v.slice(0, 16) : undefined);

interface TripRow {
  id: string;
  name: string;
  destination: string;
  start_date: string;
  end_date: string;
  travel_type: TravelType;
  tags: TripTag[];
  /** Missing until supabase/003_expenses.sql has been run */
  budget?: number | null;
  created_at: string;
  trip_members: { id: string; name: string }[];
  transports: {
    id: string;
    mode: TransportMode;
    from_place: string;
    to_place: string;
    depart_at: string;
    note: string | null;
  }[];
  packing_items: { id: string; text: string; category: PackingCategory; done: boolean }[];
  tasks: {
    id: string;
    text: string;
    due_at: string | null;
    done: boolean;
    details: string[] | null;
    transport_id: string | null;
  }[];
  itinerary_items: {
    id: string;
    title: string;
    place: string;
    start_at: string;
    end_at: string;
    is_fixed: boolean;
    note: string | null;
  }[];
}

interface ExpenseRow {
  id: string;
  trip_id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  paid_by: string | null;
  split_among: string[];
  spent_on: string;
  /** Missing until supabase/004_expense_date_range.sql has been run */
  spent_until?: string | null;
  created_at: string;
}

const fromExpenseRow = (e: ExpenseRow): Expense => ({
  id: e.id,
  title: e.title,
  category: e.category,
  amount: Number(e.amount),
  paidBy: e.paid_by ?? undefined,
  splitAmong: e.split_among,
  spentOn: e.spent_on,
  spentUntil: e.spent_until ?? undefined,
  createdAt: e.created_at,
});

const expenseRow = (tripId: string, e: Expense) => ({
  id: e.id,
  trip_id: tripId,
  title: e.title,
  category: e.category,
  amount: e.amount,
  paid_by: e.paidBy ?? null,
  split_among: e.splitAmong,
  spent_on: e.spentOn,
  // Sent only when set, so single-day expenses still save before 004_expense_date_range.sql is run.
  ...(e.spentUntil ? { spent_until: e.spentUntil } : {}),
  created_at: e.createdAt,
});

function fromRow(r: TripRow, expenses: Expense[]): Trip {
  return {
    id: r.id,
    name: r.name,
    destination: r.destination,
    startDate: r.start_date,
    endDate: r.end_date,
    travelType: r.travel_type,
    tags: r.tags,
    budget: r.budget == null ? undefined : Number(r.budget),
    expenses,
    createdAt: r.created_at,
    // trip_members has no order column; keep "Mình" first so it stays the default payer.
    members: r.trip_members
      .map((m) => ({ id: m.id, name: m.name }))
      .sort((a, b) => Number(b.name === SELF_NAME) - Number(a.name === SELF_NAME)),
    transports: r.transports.map((t) => ({
      id: t.id,
      mode: t.mode,
      from: t.from_place,
      to: t.to_place,
      departAt: toLocalTime(t.depart_at)!,
      note: t.note ?? undefined,
    })),
    packing: r.packing_items.map((p) => ({ ...p })),
    tasks: r.tasks.map((t) => ({
      id: t.id,
      text: t.text,
      dueAt: toLocalTime(t.due_at),
      done: t.done,
      details: t.details ?? undefined,
      transportId: t.transport_id ?? undefined,
    })),
    itinerary: r.itinerary_items.map((i) => ({
      id: i.id,
      title: i.title,
      place: i.place,
      startAt: toLocalTime(i.start_at)!,
      endAt: toLocalTime(i.end_at)!,
      isFixed: i.is_fixed,
      note: i.note ?? undefined,
    })),
  };
}

const itineraryRow = (tripId: string, i: ItineraryItem) => ({
  id: i.id,
  trip_id: tripId,
  title: i.title,
  place: i.place,
  start_at: i.startAt,
  end_at: i.endAt,
  is_fixed: i.isFixed,
  note: i.note ?? null,
});

const memberRow = (tripId: string, m: Member) => ({ id: m.id, trip_id: tripId, name: m.name });
const transportRow = (tripId: string, t: Transport) => ({
  id: t.id,
  trip_id: tripId,
  mode: t.mode,
  from_place: t.from,
  to_place: t.to,
  depart_at: t.departAt,
  note: t.note ?? null,
});
const packingRow = (tripId: string, p: PackingItem) => ({ ...p, trip_id: tripId });
const taskRow = (tripId: string, t: Task) => ({
  id: t.id,
  trip_id: tripId,
  text: t.text,
  due_at: t.dueAt ?? null,
  done: t.done,
  details: t.details ?? null,
  transport_id: t.transportId ?? null,
});

/* ---------- loading and error handling ---------- */

async function load() {
  loading = true;
  // Expenses are fetched on their own so trips still load before 003_expenses.sql is run.
  const [{ data, error }, spent] = await Promise.all([
    supabase
      .from("trips")
      .select("*, trip_members(*), transports(*), packing_items(*), tasks(*), itinerary_items(*)")
      .order("start_date"),
    supabase.from("expenses").select("*").order("created_at"),
  ]);
  loading = false;
  if (error) {
    syncError = `Không tải được dữ liệu: ${error.message}`;
    setCache(cache ?? []);
    return;
  }
  expensesReady = !spent.error;
  const byTrip = new Map<string, Expense[]>();
  for (const row of (spent.data ?? []) as ExpenseRow[]) {
    byTrip.set(row.trip_id, [...(byTrip.get(row.trip_id) ?? []), fromExpenseRow(row)]);
  }
  setCache((data as TripRow[]).map((r) => fromRow(r, byTrip.get(r.id) ?? [])));
}

/** Runs the database writes; on failure, shows an error and reloads the real state. */
async function persist(write: () => Promise<{ error: { message: string } | null }[]>) {
  try {
    const failed = (await write()).find((r) => r.error);
    if (failed?.error) throw new Error(failed.error.message);
  } catch (e) {
    syncError = `Chưa lưu được thay đổi: ${(e as Error).message}`;
    await load();
  }
}

/** Forget cached trips, e.g. after signing out. */
export function resetStore() {
  cache = null;
  syncError = null;
  emit();
}

/* ---------- hooks ---------- */

/** All trips, or null while loading. */
export function useTrips(): Trip[] | null {
  return useSyncExternalStore(subscribe, () => cache, () => null);
}

export function useTrip(id: string): Trip | null | undefined {
  const trips = useTrips();
  if (trips === null) return undefined; // still loading
  return trips.find((t) => t.id === id) ?? null;
}

/** False until the expenses table exists in Supabase (supabase/003_expenses.sql). */
export function useExpensesReady(): boolean {
  return useSyncExternalStore(listen, () => expensesReady, () => true);
}

export function useSyncError(): [string | null, () => void] {
  const message = useSyncExternalStore(listen, () => syncError, () => null);
  return [
    message,
    () => {
      syncError = null;
      emit();
    },
  ];
}

/* ---------- actions ---------- */

function patchTrip(id: string, change: (trip: Trip) => Trip) {
  setCache((cache ?? []).map((t) => (t.id === id ? change(t) : t)));
}

export interface NewTripInput {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  travelType: TravelType;
  tags: TripTag[];
  memberNames: string[];
  transports: Omit<Transport, "id">[];
  /** Packing list to start with (from a saved personal list); built from the kinds when unset */
  packing?: PackingItem[];
}

export function createTrip(input: NewTripInput): string {
  const abroad = input.tags.includes("abroad");
  const transports: Transport[] = input.transports.map((t) => ({ ...t, id: newId() }));
  const trip: Trip = {
    id: newId(),
    name: input.name,
    destination: input.destination,
    startDate: input.startDate,
    endDate: input.endDate,
    travelType: input.travelType,
    tags: input.tags,
    members: input.memberNames.map((name) => ({ id: newId(), name })),
    transports,
    packing: input.packing ?? buildPacking(input.tags),
    tasks: [
      ...buildGeneralTasks(input.startDate),
      ...transports.flatMap((t) => buildTransportTasks(t, abroad)),
    ],
    itinerary: [],
    expenses: [],
    createdAt: new Date().toISOString(),
  };
  setCache([...(cache ?? []), trip]);

  void persist(async () => {
    const created = await supabase.from("trips").insert({
      id: trip.id,
      name: trip.name,
      destination: trip.destination,
      start_date: trip.startDate,
      end_date: trip.endDate,
      travel_type: trip.travelType,
      tags: trip.tags,
    });
    if (created.error) return [created];
    // Tasks point at transports, so transports must exist first.
    const children = await Promise.all([
      supabase.from("trip_members").insert(trip.members.map((m) => memberRow(trip.id, m))),
      supabase.from("transports").insert(trip.transports.map((t) => transportRow(trip.id, t))),
      supabase.from("packing_items").insert(trip.packing.map((p) => packingRow(trip.id, p))),
    ]);
    const tasks = await supabase.from("tasks").insert(trip.tasks.map((t) => taskRow(trip.id, t)));
    return [...children, tasks];
  });
  return trip.id;
}

export function deleteTrip(id: string) {
  setCache((cache ?? []).filter((t) => t.id !== id));
  // Members, transports, packing items, tasks and photo rows are removed by "on delete cascade";
  // photo files in Storage are not, so they go first.
  void persist(async () => {
    await removeTripPhotoFiles(id);
    return [await supabase.from("trips").delete().eq("id", id)];
  });
}

export function addTransport(tripId: string, input: Omit<Transport, "id">) {
  const trip = cache?.find((t) => t.id === tripId);
  if (!trip) return;
  const transport: Transport = { ...input, id: newId() };
  const tasks = buildTransportTasks(transport, trip.tags.includes("abroad"));
  patchTrip(tripId, (t) => ({
    ...t,
    transports: [...t.transports, transport],
    tasks: [...t.tasks, ...tasks],
  }));
  void persist(async () => {
    const leg = await supabase.from("transports").insert(transportRow(tripId, transport));
    if (leg.error) return [leg];
    return [await supabase.from("tasks").insert(tasks.map((t) => taskRow(tripId, t)))];
  });
}


export interface TripDetailsInput {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  travelType: TravelType;
  tags: TripTag[];
}

/**
 * Edits the trip's name, destination, dates, who it is with and its kinds.
 * Kinds added here also add their packing items.
 */
export function updateTrip(tripId: string, input: TripDetailsInput) {
  const trip = cache?.find((t) => t.id === tripId);
  if (!trip) return;
  const added = input.tags.filter((t) => !trip.tags.includes(t));
  const packing = buildTagPacking(added, trip.packing);
  patchTrip(tripId, (t) => ({ ...t, ...input, packing: [...t.packing, ...packing] }));
  void persist(async () => [
    ...(packing.length
      ? [await supabase.from("packing_items").insert(packing.map((p) => packingRow(tripId, p)))]
      : []),
    await supabase
      .from("trips")
      .update({
        name: input.name,
        destination: input.destination,
        start_date: input.startDate,
        end_date: input.endDate,
        travel_type: input.travelType,
        tags: input.tags,
      })
      .eq("id", tripId),
  ]);
}

/**
 * Edits a leg and rebuilds its reminders for the new time and route,
 * keeping the ones already ticked off as done.
 */
export function updateTransport(tripId: string, transportId: string, input: Omit<Transport, "id">) {
  const trip = cache?.find((t) => t.id === tripId);
  if (!trip) return;
  const transport: Transport = { ...input, id: transportId };
  const old = trip.tasks.filter((x) => x.transportId === transportId);
  const tasks = buildTransportTasks(transport, trip.tags.includes("abroad")).map((t, i) => ({
    ...t,
    done: old[i]?.done ?? false,
  }));
  patchTrip(tripId, (t) => ({
    ...t,
    transports: t.transports.map((x) => (x.id === transportId ? transport : x)),
    tasks: [...t.tasks.filter((x) => x.transportId !== transportId), ...tasks],
  }));
  void persist(async () => {
    const leg = await supabase
      .from("transports")
      .update({ mode: input.mode, from_place: input.from, to_place: input.to, depart_at: input.departAt, note: input.note ?? null })
      .eq("id", transportId);
    if (leg.error) return [leg];
    const cleared = await supabase.from("tasks").delete().eq("transport_id", transportId);
    if (cleared.error) return [cleared];
    return [await supabase.from("tasks").insert(tasks.map((t) => taskRow(tripId, t)))];
  });
}

/** Removes the leg and the reminders generated for it (cascade in the database). */
export function removeTransport(tripId: string, transportId: string) {
  patchTrip(tripId, (t) => ({
    ...t,
    transports: t.transports.filter((x) => x.id !== transportId),
    tasks: t.tasks.filter((x) => x.transportId !== transportId),
  }));
  void persist(async () => [await supabase.from("transports").delete().eq("id", transportId)]);
}

export function addTask(tripId: string, input: { text: string; dueAt?: string }) {
  const task: Task = { id: newId(), text: input.text, dueAt: input.dueAt, done: false };
  patchTrip(tripId, (t) => ({ ...t, tasks: [...t.tasks, task] }));
  void persist(async () => [await supabase.from("tasks").insert(taskRow(tripId, task))]);
}

export function setTaskDone(tripId: string, taskId: string, done: boolean) {
  patchTrip(tripId, (t) => ({
    ...t,
    tasks: t.tasks.map((x) => (x.id === taskId ? { ...x, done } : x)),
  }));
  void persist(async () => [await supabase.from("tasks").update({ done }).eq("id", taskId)]);
}

export function removeTask(tripId: string, taskId: string) {
  patchTrip(tripId, (t) => ({ ...t, tasks: t.tasks.filter((x) => x.id !== taskId) }));
  void persist(async () => [await supabase.from("tasks").delete().eq("id", taskId)]);
}

export function addPackingItem(tripId: string, input: { text: string; category: PackingCategory }) {
  const item: PackingItem = { id: newId(), ...input, done: false };
  patchTrip(tripId, (t) => ({ ...t, packing: [...t.packing, item] }));
  void persist(async () => [await supabase.from("packing_items").insert(packingRow(tripId, item))]);
}

export function setPackingDone(tripId: string, itemId: string, done: boolean) {
  patchTrip(tripId, (t) => ({
    ...t,
    packing: t.packing.map((x) => (x.id === itemId ? { ...x, done } : x)),
  }));
  void persist(async () => [
    await supabase.from("packing_items").update({ done }).eq("id", itemId),
  ]);
}

export type ItineraryInput = Omit<ItineraryItem, "id">;

export function addItineraryItem(tripId: string, input: ItineraryInput) {
  const item: ItineraryItem = { id: newId(), ...input };
  patchTrip(tripId, (t) => ({ ...t, itinerary: [...t.itinerary, item] }));
  void persist(async () => [
    await supabase.from("itinerary_items").insert(itineraryRow(tripId, item)),
  ]);
}

/** Adds many items in one insert (all or nothing); returns their ids so the import can be undone. */
export function addItineraryItems(tripId: string, inputs: ItineraryInput[]): string[] {
  if (inputs.length === 0) return [];
  const items: ItineraryItem[] = inputs.map((input) => ({ id: newId(), ...input }));
  patchTrip(tripId, (t) => ({ ...t, itinerary: [...t.itinerary, ...items] }));
  void persist(async () => [
    await supabase.from("itinerary_items").insert(items.map((i) => itineraryRow(tripId, i))),
  ]);
  return items.map((i) => i.id);
}

export function removeItineraryItems(tripId: string, itemIds: string[]) {
  if (itemIds.length === 0) return;
  const ids = new Set(itemIds);
  patchTrip(tripId, (t) => ({ ...t, itinerary: t.itinerary.filter((x) => !ids.has(x.id)) }));
  void persist(async () => [await supabase.from("itinerary_items").delete().in("id", itemIds)]);
}

export function updateItineraryItem(tripId: string, itemId: string, input: ItineraryInput) {
  const item: ItineraryItem = { id: itemId, ...input };
  patchTrip(tripId, (t) => ({
    ...t,
    itinerary: t.itinerary.map((x) => (x.id === itemId ? item : x)),
  }));
  const changes = {
    title: item.title,
    place: item.place,
    start_at: item.startAt,
    end_at: item.endAt,
    is_fixed: item.isFixed,
    note: item.note ?? null,
  };
  void persist(async () => [
    await supabase.from("itinerary_items").update(changes).eq("id", itemId),
  ]);
}

export function removeItineraryItem(tripId: string, itemId: string) {
  patchTrip(tripId, (t) => ({ ...t, itinerary: t.itinerary.filter((x) => x.id !== itemId) }));
  void persist(async () => [await supabase.from("itinerary_items").delete().eq("id", itemId)]);
}

export function removePackingItem(tripId: string, itemId: string) {
  patchTrip(tripId, (t) => ({ ...t, packing: t.packing.filter((x) => x.id !== itemId) }));
  void persist(async () => [await supabase.from("packing_items").delete().eq("id", itemId)]);
}

/* ---------- who is travelling ---------- */

export function setTravelType(tripId: string, travelType: TravelType) {
  patchTrip(tripId, (t) => ({ ...t, travelType }));
  void persist(async () => [
    await supabase.from("trips").update({ travel_type: travelType }).eq("id", tripId),
  ]);
}

export function addMember(tripId: string, name: string) {
  const member: Member = { id: newId(), name };
  patchTrip(tripId, (t) => ({ ...t, members: [...t.members, member] }));
  void persist(async () => [await supabase.from("trip_members").insert(memberRow(tripId, member))]);
}

/** Callers must make sure none of these members is used by an expense (see memberInUse). */
export function removeMembers(tripId: string, memberIds: string[]) {
  if (memberIds.length === 0) return;
  patchTrip(tripId, (t) => ({ ...t, members: t.members.filter((m) => !memberIds.includes(m.id)) }));
  void persist(async () => [await supabase.from("trip_members").delete().in("id", memberIds)]);
}

/* ---------- budget and expenses ---------- */

export function setBudget(tripId: string, budget: number | undefined) {
  patchTrip(tripId, (t) => ({ ...t, budget }));
  void persist(async () => [
    await supabase.from("trips").update({ budget: budget ?? null }).eq("id", tripId),
  ]);
}

export type ExpenseInput = Omit<Expense, "id" | "createdAt">;

export function addExpenses(tripId: string, inputs: ExpenseInput[]) {
  if (inputs.length === 0) return;
  const createdAt = new Date().toISOString();
  const items: Expense[] = inputs.map((input) => ({ id: newId(), createdAt, ...input }));
  patchTrip(tripId, (t) => ({ ...t, expenses: [...t.expenses, ...items] }));
  void persist(async () => [
    await supabase.from("expenses").insert(items.map((e) => expenseRow(tripId, e))),
  ]);
}

export function updateExpense(tripId: string, expenseId: string, input: ExpenseInput) {
  const before = cache?.find((t) => t.id === tripId)?.expenses.find((x) => x.id === expenseId);
  patchTrip(tripId, (t) => ({
    ...t,
    expenses: t.expenses.map((x) => (x.id === expenseId ? { ...x, ...input } : x)),
  }));
  const changes = {
    title: input.title,
    category: input.category,
    amount: input.amount,
    paid_by: input.paidBy ?? null,
    split_among: input.splitAmong,
    spent_on: input.spentOn,
    // Touch the column only when a range is set or cleared (see expenseRow).
    ...(input.spentUntil || before?.spentUntil ? { spent_until: input.spentUntil ?? null } : {}),
  };
  void persist(async () => [await supabase.from("expenses").update(changes).eq("id", expenseId)]);
}

export function removeExpense(tripId: string, expenseId: string) {
  patchTrip(tripId, (t) => ({ ...t, expenses: t.expenses.filter((x) => x.id !== expenseId) }));
  void persist(async () => [await supabase.from("expenses").delete().eq("id", expenseId)]);
}
