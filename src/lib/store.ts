"use client";

/**
 * Trip storage backed by Supabase.
 *
 * Trips are kept in an in-memory cache, with a copy on the device (src/data) so they
 * open without a connection. Every action updates the cache first, so the screen responds
 * instantly, then waits in the outbox until Supabase has it. If the server refuses a
 * change, the cache is reloaded from Supabase and an error is shown.
 * Row Level Security (supabase/007_sharing.sql) limits every query to trips the signed-in
 * user owns or has joined. Other members change trips too, so they are also read again
 * when the app comes back to the front.
 */
import { useSyncExternalStore } from "react";
import { clearLocalData, db, type Op } from "@/data/db";
import { enqueue, flushOutbox, isTemporary, pendingCount, sendNow } from "@/data/outbox";
import { watchNetwork } from "@/platform/network";
import { saveOfflineShell } from "@/platform/offlineShell";
import { createClient } from "@/utils/supabase/client";
import { buildGeneralTasks, buildPacking, buildTagPacking, buildTransportTasks, newId } from "./generate";
import { resetPackingTemplates } from "./packingTemplates";
import type {
  CategoryLabels,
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

/** Name of the owner's own member row until they invite someone; also how your own name is shown to you. */
export const SELF_NAME = "Mình";

/* ---------- sharing: invites, requests, notices ---------- */

export interface JoinRequest {
  id: string;
  tripId: string;
  tripName: string;
  name: string;
  email: string;
  /** Says they are someone already on the member list */
  claimsMember: boolean;
  /** Sent by the signed-in user, waiting for the owner */
  mine: boolean;
}

/** An editor waiting for the owner's yes to change an expense of a trip that has started. */
export interface ExpenseRequest {
  id: string;
  tripId: string;
  expenseId: string;
  /** Account that asked (Member.accountId) */
  requestedBy: string;
  /** Members to take out of the split; undefined = delete the expense */
  removeMembers?: string[];
  mine: boolean;
}

export type NoticeKind =
  | "join_approved"
  | "join_rejected"
  | "edit_granted"
  | "edit_declined"
  | "edit_revoked"
  | "removed"
  | "owner_received"
  | "member_left"
  | "photo_deleted"
  | "expense_approved"
  | "expense_declined"
  | "task_assigned"
  | "task_nudge";

export interface Notice {
  id: string;
  tripId: string;
  tripName: string;
  kind: NoticeKind;
  /** The task's or expense's text, or how many photos were deleted */
  detail?: string;
  /** Who did it, as named in the trip */
  actor?: string;
}

export interface Invite {
  tripId: string;
  token: string;
  /** ISO time with zone */
  expiresAt: string;
}

export interface Sharing {
  /** False while supabase/007_sharing.sql has not been run */
  ready: boolean;
  /** The signed-in user; "" until loaded */
  userId: string;
  requests: JoinRequest[];
  /** Empty while supabase/010_expense_approval.sql has not been run */
  expenseRequests: ExpenseRequest[];
  notices: Notice[];
  invites: Invite[];
}

const NO_SHARING: Sharing = { ready: true, userId: "", requests: [], expenseRequests: [], notices: [], invites: [] };

/* ---------- cache ---------- */

const listeners = new Set<() => void>();
let cache: Trip[] | null = null;
let loading = false;
/** True once the on-device copy has been read; it must not be overwritten before that. */
let started = false;
let userId: string | undefined;
let syncError: string | null = null;
/** False while supabase/003_expenses.sql has not been run, so the Chi phí tab can say so. */
let expensesReady = true;
let sharing: Sharing = NO_SHARING;

function emit() {
  listeners.forEach((l) => l());
}

function setCache(trips: Trip[]) {
  cache = trips;
  saveSnapshot();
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
  if (!started && !loading) void start();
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
  /** Missing until supabase/010_expense_approval.sql has been run */
  category_labels?: CategoryLabels;
  created_at: string;
  owner_id: string;
  trip_members: {
    id: string;
    name: string;
    /** This and the next two are missing until supabase/007_sharing.sql has been run */
    user_id?: string | null;
    can_edit?: boolean;
    edit_requested_at?: string | null;
  }[];
  transports: {
    id: string;
    mode: TransportMode;
    from_place: string;
    to_place: string;
    depart_at: string;
    note: string | null;
  }[];
  packing_items: {
    id: string;
    text: string;
    category: PackingCategory;
    done: boolean;
    /** null = the group's list; missing until supabase/007_sharing.sql has been run */
    owner_id?: string | null;
  }[];
  tasks: {
    id: string;
    text: string;
    due_at: string | null;
    done: boolean;
    details: string[] | null;
    transport_id: string | null;
    /** This and the next are missing until supabase/008_task_assignee.sql has been run */
    assignee_id?: string | null;
    last_nudged_at?: string | null;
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

function fromMemberRow(m: TripRow["trip_members"][number], trip: TripRow, userId: string): Member {
  const isMe = m.user_id ? m.user_id === userId : m.name === SELF_NAME && trip.owner_id === userId;
  return {
    id: m.id,
    name: isMe ? SELF_NAME : m.name,
    savedName: m.name,
    isMe,
    isOwner: m.user_id === trip.owner_id,
    hasAccount: !!m.user_id,
    accountId: m.user_id ?? undefined,
    canEdit: !!m.can_edit,
    wantsEdit: !!m.edit_requested_at,
  };
}

function fromRow(r: TripRow, expenses: Expense[], userId: string): Trip {
  const members = r.trip_members
    .map((m) => fromMemberRow(m, r, userId))
    // trip_members has no order column; keep "Mình" first so it stays the default payer.
    .sort((a, b) => Number(!!b.isMe) - Number(!!a.isMe) || a.name.localeCompare(b.name, "vi"));
  return {
    id: r.id,
    role: r.owner_id === userId ? "owner" : members.some((m) => m.isMe && m.canEdit) ? "editor" : "member",
    name: r.name,
    destination: r.destination,
    startDate: r.start_date,
    endDate: r.end_date,
    travelType: r.travel_type,
    tags: r.tags,
    budget: r.budget == null ? undefined : Number(r.budget),
    categoryLabels: r.category_labels,
    expenses,
    createdAt: r.created_at,
    members,
    transports: r.transports.map((t) => ({
      id: t.id,
      mode: t.mode,
      from: t.from_place,
      to: t.to_place,
      departAt: toLocalTime(t.depart_at)!,
      note: t.note ?? undefined,
    })),
    packing: r.packing_items.map((p) => ({
      id: p.id,
      text: p.text,
      category: p.category,
      done: p.done,
      shared: p.owner_id === null,
    })),
    tasks: r.tasks.map((t) => ({
      id: t.id,
      text: t.text,
      dueAt: toLocalTime(t.due_at),
      done: t.done,
      details: t.details ?? undefined,
      transportId: t.transport_id ?? undefined,
      assigneeId: t.assignee_id ?? undefined,
      nudgedAt: t.last_nudged_at ?? undefined,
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

const memberRow = (tripId: string, m: Member) => ({ id: m.id, trip_id: tripId, name: m.savedName });
const transportRow = (tripId: string, t: Transport) => ({
  id: t.id,
  trip_id: tripId,
  mode: t.mode,
  from_place: t.from,
  to_place: t.to,
  depart_at: t.departAt,
  note: t.note ?? null,
});
/** Personal items leave owner_id out: the database fills in the signed-in user. */
const packingRow = (tripId: string, p: PackingItem) => ({
  id: p.id,
  trip_id: tripId,
  text: p.text,
  category: p.category,
  done: p.done,
  ...(p.shared ? { owner_id: null } : {}),
});
const taskRow = (tripId: string, t: Task) => ({
  id: t.id,
  trip_id: tripId,
  text: t.text,
  due_at: t.dueAt ?? null,
  done: t.done,
  details: t.details ?? null,
  transport_id: t.transportId ?? null,
  ...(t.assigneeId ? { assignee_id: t.assigneeId } : {}),
});

/* ---------- on-device copy ---------- */

let snapshotQueued = false;

/** Saves the cache on the device; several updates in a row are saved once. */
function saveSnapshot() {
  if (snapshotQueued || !started) return;
  snapshotQueued = true;
  queueMicrotask(() => {
    snapshotQueued = false;
    if (cache) db.snapshots.put({ key: "trips", userId, trips: cache }).catch(() => {});
  });
}

/** Shows the saved trips straight away, then brings them up to date. */
async function start() {
  loading = true;
  const mine = epoch;
  try {
    const { data } = await supabase.auth.getSession();
    const signedIn = data.session?.user.id;
    if (mine === epoch) userId = signedIn; // known even when on-device storage is refused below
    const saved = await db.snapshots.get("trips");
    if (mine !== epoch) return;
    if (saved?.userId && signedIn && saved.userId !== signedIn) await clearLocalData();
    else if (saved) {
      // A trip may have been created before this finished, e.g. when the app opens on /trips/new.
      const created = cache ?? [];
      cache = [...saved.trips.filter((t) => !created.some((c) => c.id === t.id)), ...created];
      emit();
    }
    // Offline with an expired session there is no signed-in id: the saved copy tells whose trips these are.
    userId = signedIn ?? saved?.userId;
  } catch {
    // No on-device storage (some private windows): work online only.
  }
  if (mine !== epoch) return;
  loading = false;
  started = true;
  if (cache) saveSnapshot();
  watch();
  await sync();
}

/* ---------- loading and sending changes ---------- */

export interface SyncState {
  offline: boolean;
  pending: number;
}

const IDLE: SyncState = { offline: false, pending: 0 };
const RETRY_MS = 20_000;
/** Coming back to the app sooner than this does not read the trips again. */
const FRESH_MS = 10_000;
let loadedAt = 0;
let syncState = IDLE;
/** Goes up at every sign-in or sign-out, so answers meant for the previous account are ignored. */
let epoch = 0;
/** Goes up at every edit, so a slower read never overwrites a newer edit. */
let edits = 0;
let syncing: Promise<void> | null = null;
let syncAgain = false;
/** Set when the trips must be read again, not only sent */
let readNeeded = false;
let watching = false;

function setSyncState(next: SyncState) {
  if (next.offline === syncState.offline && next.pending === syncState.pending) return;
  syncState = next;
  emit();
}

function watch() {
  if (watching) return;
  watching = true;
  const retry = () => {
    if (syncState.offline || syncState.pending > 0) void sync();
  };
  const onReturn = () => {
    // Before the start-up check, waiting changes may belong to the previous account.
    if (started && Date.now() - loadedAt > FRESH_MS) void sync();
    else retry();
  };
  watchNetwork(onReturn, () => setSyncState({ ...syncState, offline: true }));
  setInterval(retry, RETRY_MS);
}

/**
 * Sends waiting changes, then reads the trips again if asked to, after a refused change,
 * or after being offline. A call made meanwhile runs once more afterwards.
 */
function sync(read = true): Promise<void> {
  readNeeded ||= read;
  if (syncing) {
    syncAgain = true;
    return syncing;
  }
  syncing = (async () => {
    do {
      syncAgain = false;
      await syncOnce();
    } while (syncAgain);
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

/** Reads everything again, e.g. after answering a request. */
export async function refresh() {
  if (!started) return loading ? undefined : start();
  edits++; // a read already under way may predate what the caller just did
  await sync();
}

async function syncOnce() {
  const mine = epoch;
  const count = () => pendingCount().catch(() => 0);
  const { done, refused } = await flushOutbox(userId).catch(() => ({ done: true, refused: null }));
  if (mine !== epoch) return;
  if (refused) syncError = `Chưa lưu được thay đổi: ${refused}`;
  if (!done) return setSyncState({ offline: true, pending: await count() });
  if (!readNeeded && !refused && !syncState.offline && cache) {
    const pending = await count();
    if (pending > 0) syncAgain = true; // edited while sending
    return setSyncState({ offline: false, pending });
  }
  const before = edits;
  const answer = await load();
  if (mine !== epoch) return;
  const pending = await count();
  if (answer === "offline") return setSyncState({ offline: true, pending });
  setSyncState({ offline: false, pending });
  if (!answer) return;
  if (edits !== before || pending > 0) {
    syncAgain = true; // edited while reading: send that first, then read again
    return;
  }
  readNeeded = false;
  loadedAt = Date.now();
  expensesReady = answer.expensesReady;
  sharing = answer.sharing;
  setCache(answer.trips);
  void saveOfflineShell();
}

interface RequestRow {
  id: string;
  trip_id: string;
  user_id: string;
  member_id: string | null;
  name: string;
  email: string;
  trip_name: string;
}

interface ExpenseRequestRow {
  id: string;
  trip_id: string;
  expense_id: string;
  requested_by: string;
  remove_members: string[] | null;
}

async function loadSharing(userId: string): Promise<Sharing> {
  const [requests, notices, invites, changes] = await Promise.all([
    supabase.from("trip_join_requests").select("id, trip_id, user_id, member_id, name, email, trip_name").order("created_at"),
    supabase.from("notices").select("*").order("created_at", { ascending: false }),
    supabase.from("trip_invites").select("trip_id, token, expires_at"),
    supabase.from("expense_requests").select("id, trip_id, expense_id, requested_by, remove_members").order("created_at"),
  ]);
  if (requests.error || notices.error || invites.error) {
    // Only a missing table means "not set up"; after a network hiccup keep what was there.
    const missing = [requests, notices, invites].some((r) => r.error?.code === "PGRST205" || r.error?.code === "42P01");
    return missing ? { ...NO_SHARING, userId, ready: false } : { ...sharing, userId };
  }
  return {
    ready: true,
    userId,
    requests: (requests.data as RequestRow[]).map((r) => ({
      id: r.id,
      tripId: r.trip_id,
      tripName: r.trip_name,
      name: r.name,
      email: r.email,
      claimsMember: r.member_id !== null,
      mine: r.user_id === userId,
    })),
    // Any error here, such as a table not made yet, leaves the rest of sharing working.
    expenseRequests: changes.error
      ? sharing.expenseRequests
      : (changes.data as ExpenseRequestRow[]).map((r) => ({
          id: r.id,
          tripId: r.trip_id,
          expenseId: r.expense_id,
          requestedBy: r.requested_by,
          removeMembers: r.remove_members ?? undefined,
          mine: r.requested_by === userId,
        })),
    notices: notices.data.map((n) => ({ id: n.id, tripId: n.trip_id, tripName: n.trip_name, kind: n.kind as NoticeKind, detail: n.detail ?? undefined, actor: n.actor ?? undefined })),
    invites: invites.data.map((i) => ({ tripId: i.trip_id, token: i.token, expiresAt: i.expires_at })),
  };
}

/** Reads all trips; "offline" when there was no answer, null when the server reported an error. */
async function load(): Promise<{ trips: Trip[]; expensesReady: boolean; sharing: Sharing } | "offline" | null> {
  const me = userId;
  if (!me) return null; // signed out: nothing to read
  // Expenses are fetched on their own so trips still load before 003_expenses.sql is run.
  const [{ data, error, status }, spent, shared] = await Promise.all([
    supabase
      .from("trips")
      .select("*, trip_members(*), transports(*), packing_items(*), tasks(*), itinerary_items(*)")
      .order("start_date"),
    supabase.from("expenses").select("*").order("created_at"),
    loadSharing(me),
  ]);
  // Never show trips without their expenses because only that half failed to arrive.
  if ((error && isTemporary(status)) || (spent.error && isTemporary(spent.status))) return "offline";
  if (error) {
    syncError = `Không tải được dữ liệu: ${error.message}`;
    emit();
    return null;
  }
  const byTrip = new Map<string, Expense[]>();
  for (const row of (spent.data ?? []) as ExpenseRow[]) {
    byTrip.set(row.trip_id, [...(byTrip.get(row.trip_id) ?? []), fromExpenseRow(row)]);
  }
  return {
    trips: (data as TripRow[]).map((r) => fromRow(r, byTrip.get(r.id) ?? [], me)),
    expensesReady: !spent.error,
    sharing: shared,
  };
}

const insert = (table: string, rows: object[]): Op => ({ kind: "insert", table, rows });
const update = (table: string, id: string, values: object): Op => ({ kind: "update", table, id, values });
const remove = (table: string, ids: string[], column = "id"): Op => ({ kind: "delete", table, column, ids });

/** Stores the writes of one action on the device, then sends them as soon as there is a connection. */
function persist(ops: Op[]) {
  edits++;
  const toSend = ops.filter((op) => op.kind !== "insert" || op.rows.length > 0);
  enqueue(toSend).then(
    () => sync(false),
    async () => {
      // This browser refuses on-device storage: send directly.
      const failed = await sendNow(toSend);
      if (failed) syncError = `Chưa lưu được thay đổi: ${failed}`;
      await sync();
    },
  );
}

/** Forget the trips in memory, e.g. after signing in. The on-device copy is checked against the new account. */
export function resetStore() {
  epoch++;
  cache = null;
  loading = false;
  started = false;
  userId = undefined;
  loadedAt = 0;
  sharing = NO_SHARING;
  resetPackingTemplates();
  syncError = null;
  syncState = IDLE;
  emit();
}

/** Changes not on the server yet, after one more try to send them. */
export async function unsentChanges(): Promise<number> {
  await sync(false);
  return pendingCount().catch(() => 0);
}

/** Forget everything about this account on the device, after signing out or deleting the account. */
export async function forgetAccount() {
  resetStore();
  await clearLocalData().catch(() => {});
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

export function useSharing(): Sharing {
  return useSyncExternalStore(listen, () => sharing, () => NO_SHARING);
}

/** Changes the sharing state on screen; the write itself is in lib/sharing.ts. */
export function patchSharing(change: (s: Sharing) => Sharing) {
  edits++;
  sharing = change(sharing);
  emit();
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

/** Whether the last request got no answer, and how many changes are waiting to be sent. */
export function useSyncState(): SyncState {
  return useSyncExternalStore(listen, () => syncState, () => IDLE);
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
  if (!started && !loading) void start(); // nothing on /trips/new has read the trips yet
  const abroad = input.tags.includes("abroad");
  const transports: Transport[] = input.transports.map((t) => ({ ...t, id: newId() }));
  const trip: Trip = {
    id: newId(),
    role: "owner",
    name: input.name,
    destination: input.destination,
    startDate: input.startDate,
    endDate: input.endDate,
    travelType: input.travelType,
    tags: input.tags,
    members: input.memberNames.map((name) => ({
      id: newId(),
      name,
      savedName: name,
      isMe: name === SELF_NAME,
      isOwner: name === SELF_NAME,
      hasAccount: name === SELF_NAME,
    })),
    transports,
    packing: input.packing ?? buildPacking(input.tags),
    tasks: [
      ...buildGeneralTasks(input.startDate),
      ...transports.flatMap((t) => buildTransportTasks(t, abroad)),
    ],
    itinerary: [],
    categoryLabels: {},
    expenses: [],
    createdAt: new Date().toISOString(),
  };
  setCache([...(cache ?? []), trip]);

  persist([
    insert("trips", [
      {
        id: trip.id,
        name: trip.name,
        destination: trip.destination,
        start_date: trip.startDate,
        end_date: trip.endDate,
        travel_type: trip.travelType,
        tags: trip.tags,
      },
    ]),
    insert("trip_members", trip.members.map((m) => memberRow(trip.id, m))),
    insert("transports", trip.transports.map((t) => transportRow(trip.id, t))),
    insert("packing_items", trip.packing.map((p) => packingRow(trip.id, p))),
    // Tasks point at transports, so transports must exist first.
    insert("tasks", trip.tasks.map((t) => taskRow(trip.id, t))),
  ]);
  return trip.id;
}

export function deleteTrip(id: string) {
  setCache((cache ?? []).filter((t) => t.id !== id));
  // Members, transports, packing items, tasks and photo rows are removed by "on delete cascade";
  // photo files in Storage are not, so they go first.
  persist([{ kind: "delete-photos", tripId: id }, remove("trips", [id])]);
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
  persist([
    insert("transports", [transportRow(tripId, transport)]),
    insert("tasks", tasks.map((t) => taskRow(tripId, t))),
  ]);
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
  persist([
    insert("packing_items", packing.map((p) => packingRow(tripId, p))),
    update("trips", tripId, {
      name: input.name,
      destination: input.destination,
      start_date: input.startDate,
      end_date: input.endDate,
      travel_type: input.travelType,
      tags: input.tags,
    }),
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
    assigneeId: old[i]?.assigneeId,
  }));
  patchTrip(tripId, (t) => ({
    ...t,
    transports: t.transports.map((x) => (x.id === transportId ? transport : x)),
    tasks: [...t.tasks.filter((x) => x.transportId !== transportId), ...tasks],
  }));
  persist([
    update("transports", transportId, {
      mode: input.mode,
      from_place: input.from,
      to_place: input.to,
      depart_at: input.departAt,
      note: input.note ?? null,
    }),
    remove("tasks", [transportId], "transport_id"),
    insert("tasks", tasks.map((t) => taskRow(tripId, t))),
  ]);
}

/** Removes the leg and the reminders generated for it (cascade in the database). */
export function removeTransport(tripId: string, transportId: string) {
  patchTrip(tripId, (t) => ({
    ...t,
    transports: t.transports.filter((x) => x.id !== transportId),
    tasks: t.tasks.filter((x) => x.transportId !== transportId),
  }));
  persist([remove("transports", [transportId])]);
}

export function addTask(tripId: string, input: { text: string; dueAt?: string; assigneeId?: string }) {
  const task: Task = { id: newId(), ...input, done: false };
  patchTrip(tripId, (t) => ({ ...t, tasks: [...t.tasks, task] }));
  persist([insert("tasks", [taskRow(tripId, task)])]);
}

export function setTaskDone(tripId: string, taskId: string, done: boolean) {
  patchTrip(tripId, (t) => ({
    ...t,
    tasks: t.tasks.map((x) => (x.id === taskId ? { ...x, done } : x)),
  }));
  persist([update("tasks", taskId, { done })]);
}

/** Puts a member in charge of a task; undefined for nobody. */
export function assignTask(tripId: string, taskId: string, assigneeId: string | undefined) {
  patchTrip(tripId, (t) => ({
    ...t,
    tasks: t.tasks.map((x) => (x.id === taskId ? { ...x, assigneeId } : x)),
  }));
  persist([update("tasks", taskId, { assignee_id: assigneeId ?? null })]);
}

export function removeTask(tripId: string, taskId: string) {
  patchTrip(tripId, (t) => ({ ...t, tasks: t.tasks.filter((x) => x.id !== taskId) }));
  persist([remove("tasks", [taskId])]);
}

export function addPackingItem(tripId: string, input: { text: string; category: PackingCategory; shared?: boolean }) {
  const item: PackingItem = { id: newId(), ...input, done: false };
  patchTrip(tripId, (t) => ({ ...t, packing: [...t.packing, item] }));
  persist([insert("packing_items", [packingRow(tripId, item)])]);
}

export function setPackingDone(tripId: string, itemId: string, done: boolean) {
  patchTrip(tripId, (t) => ({
    ...t,
    packing: t.packing.map((x) => (x.id === itemId ? { ...x, done } : x)),
  }));
  persist([update("packing_items", itemId, { done })]);
}

/** Starts a personal list for someone who joined later, with the usual items for this kind of trip. */
export function addSuggestedPacking(tripId: string) {
  const trip = cache?.find((t) => t.id === tripId);
  if (!trip) return;
  const items = buildPacking(trip.tags);
  patchTrip(tripId, (t) => ({ ...t, packing: [...t.packing, ...items] }));
  persist([insert("packing_items", items.map((p) => packingRow(tripId, p)))]);
}

export type ItineraryInput = Omit<ItineraryItem, "id">;

export function addItineraryItem(tripId: string, input: ItineraryInput) {
  const item: ItineraryItem = { id: newId(), ...input };
  patchTrip(tripId, (t) => ({ ...t, itinerary: [...t.itinerary, item] }));
  persist([insert("itinerary_items", [itineraryRow(tripId, item)])]);
}

/** Adds many items in one insert (all or nothing); returns their ids so the import can be undone. */
export function addItineraryItems(tripId: string, inputs: ItineraryInput[]): string[] {
  if (inputs.length === 0) return [];
  const items: ItineraryItem[] = inputs.map((input) => ({ id: newId(), ...input }));
  patchTrip(tripId, (t) => ({ ...t, itinerary: [...t.itinerary, ...items] }));
  persist([insert("itinerary_items", items.map((i) => itineraryRow(tripId, i)))]);
  return items.map((i) => i.id);
}

export function removeItineraryItems(tripId: string, itemIds: string[]) {
  if (itemIds.length === 0) return;
  const ids = new Set(itemIds);
  patchTrip(tripId, (t) => ({ ...t, itinerary: t.itinerary.filter((x) => !ids.has(x.id)) }));
  persist([remove("itinerary_items", itemIds)]);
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
  persist([update("itinerary_items", itemId, changes)]);
}

export function removeItineraryItem(tripId: string, itemId: string) {
  patchTrip(tripId, (t) => ({ ...t, itinerary: t.itinerary.filter((x) => x.id !== itemId) }));
  persist([remove("itinerary_items", [itemId])]);
}

export function removePackingItem(tripId: string, itemId: string) {
  patchTrip(tripId, (t) => ({ ...t, packing: t.packing.filter((x) => x.id !== itemId) }));
  persist([remove("packing_items", [itemId])]);
}

/* ---------- who is travelling ---------- */

export function setTravelType(tripId: string, travelType: TravelType) {
  patchTrip(tripId, (t) => ({ ...t, travelType }));
  persist([update("trips", tripId, { travel_type: travelType })]);
}

export function addMember(tripId: string, name: string) {
  const member: Member = { id: newId(), name, savedName: name };
  patchTrip(tripId, (t) => ({ ...t, members: [...t.members, member] }));
  persist([insert("trip_members", [memberRow(tripId, member)])]);
}

/**
 * Also takes them out of every split, so the people left share those expenses.
 * Callers must first make sure expensesBlockingRemoval finds nothing.
 */
export function removeMembers(tripId: string, memberIds: string[]) {
  if (memberIds.length === 0) return;
  const splitWithout = (e: Expense) => e.splitAmong.filter((id) => !memberIds.includes(id));
  const shared = (cache?.find((t) => t.id === tripId)?.expenses ?? []).filter(
    (e) => splitWithout(e).length < e.splitAmong.length,
  );
  patchTrip(tripId, (t) => ({
    ...t,
    expenses: t.expenses.map((e) => ({ ...e, splitAmong: splitWithout(e) })),
    members: t.members.filter((m) => !memberIds.includes(m.id)),
    tasks: t.tasks.map((x) => (x.assigneeId && memberIds.includes(x.assigneeId) ? { ...x, assigneeId: undefined } : x)),
  }));
  persist([
    ...shared.map((e) => update("expenses", e.id, { split_among: splitWithout(e) })),
    remove("trip_members", memberIds),
  ]);
}

/* ---------- budget and expenses ---------- */

export function setBudget(tripId: string, budget: number | undefined) {
  patchTrip(tripId, (t) => ({ ...t, budget }));
  persist([update("trips", tripId, { budget: budget ?? null })]);
}

/** Adds, renames or removes spending categories for this trip (owner only). */
export function setCategoryLabels(tripId: string, categoryLabels: CategoryLabels) {
  patchTrip(tripId, (t) => ({ ...t, categoryLabels }));
  persist([update("trips", tripId, { category_labels: categoryLabels })]);
}

export type ExpenseInput = Omit<Expense, "id" | "createdAt">;

export function addExpenses(tripId: string, inputs: ExpenseInput[]) {
  if (inputs.length === 0) return;
  const createdAt = new Date().toISOString();
  const items: Expense[] = inputs.map((input) => ({ id: newId(), createdAt, ...input }));
  patchTrip(tripId, (t) => ({ ...t, expenses: [...t.expenses, ...items] }));
  persist([insert("expenses", items.map((e) => expenseRow(tripId, e)))]);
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
  persist([update("expenses", expenseId, changes)]);
}

export function removeExpense(tripId: string, expenseId: string) {
  patchTrip(tripId, (t) => ({ ...t, expenses: t.expenses.filter((x) => x.id !== expenseId) }));
  persist([remove("expenses", [expenseId])]);
}
