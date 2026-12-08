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
import { buildGeneralTasks, buildPacking, buildTransportTasks, newId } from "./generate";
import type {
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

/* ---------- cache ---------- */

const listeners = new Set<() => void>();
let cache: Trip[] | null = null;
let loading = false;
let syncError: string | null = null;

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

function fromRow(r: TripRow): Trip {
  return {
    id: r.id,
    name: r.name,
    destination: r.destination,
    startDate: r.start_date,
    endDate: r.end_date,
    travelType: r.travel_type,
    tags: r.tags,
    createdAt: r.created_at,
    members: r.trip_members.map((m) => ({ id: m.id, name: m.name })),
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
  const { data, error } = await supabase
    .from("trips")
    .select("*, trip_members(*), transports(*), packing_items(*), tasks(*), itinerary_items(*)")
    .order("start_date");
  loading = false;
  if (error) {
    syncError = `Không tải được dữ liệu: ${error.message}`;
    setCache(cache ?? []);
    return;
  }
  setCache((data as TripRow[]).map(fromRow));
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
    packing: buildPacking(input.tags),
    tasks: [
      ...buildGeneralTasks(input.startDate),
      ...transports.flatMap((t) => buildTransportTasks(t, abroad)),
    ],
    itinerary: [],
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
  // Members, transports, packing items and tasks are removed by "on delete cascade".
  void persist(async () => [await supabase.from("trips").delete().eq("id", id)]);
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
