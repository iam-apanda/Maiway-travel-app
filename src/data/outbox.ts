/**
 * Changes waiting to reach Supabase. Each is stored on the device first, then sent
 * in order, so an edit made without a connection survives closing the app.
 */
import { withLock } from "@/platform/lock";
import { removeTripPhotoFiles } from "@/lib/photos";
import { createClient } from "@/utils/supabase/client";
import { type Change, db, type Op } from "./db";

const supabase = createClient();

type Outcome = { kind: "ok" } | { kind: "retry" } | { kind: "refused"; message: string };

/** No answer, an expired session, or a busy server: worth sending again later. */
export const isTemporary = (status: number) =>
  status === 0 || status === 401 || status === 408 || status === 429 || status >= 500;

async function send(op: Op): Promise<Outcome> {
  if (op.kind === "delete-photos")
    return (await removeTripPhotoFiles(op.tripId)) ? { kind: "ok" } : { kind: "retry" };

  const table = supabase.from(op.table);
  const { error, status } =
    op.kind === "insert"
      ? await table.insert(op.rows)
      : op.kind === "update"
        ? await table.update(op.values).eq("id", op.id)
        : await table.delete().in(op.column, op.ids);
  if (!error) return { kind: "ok" };
  // Already there: an earlier try arrived but its answer was lost. Ids are random, so it is the same row.
  if (op.kind === "insert" && error.code === "23505") return { kind: "ok" };
  return isTemporary(status) ? { kind: "retry" } : { kind: "refused", message: error.message };
}

let adding: Promise<unknown> = Promise.resolve();

/** Stores a change. Calls are chained so changes keep the order they were made in. */
export function enqueue(ops: Op[]): Promise<unknown> {
  adding = adding.catch(() => {}).then(() => db.outbox.add({ ops }));
  return adding;
}

export const pendingCount = async () => {
  await adding.catch(() => {});
  return db.outbox.count();
};

/** Sends one change directly, for browsers that refuse on-device storage. */
export async function sendNow(ops: Op[]): Promise<string | null> {
  for (const op of ops) {
    const result = await send(op);
    if (result.kind === "refused") return result.message;
    if (result.kind === "retry") return "mất kết nối";
  }
  return null;
}

export interface FlushResult {
  /** False when changes are still waiting */
  done: boolean;
  /** Set when the server refused a change; that change is dropped */
  refused: string | null;
}

/** Sends everything waiting, oldest first. One tab at a time, so nothing is sent twice. */
export function flushOutbox(userId: string | undefined): Promise<FlushResult> {
  return withLock("maiway-outbox", async () => {
    let refused: string | null = null;
    for (;;) {
      await adding.catch(() => {});
      const change: Change | undefined = await db.outbox.orderBy("seq").first();
      if (!change) return { done: true, refused };
      // Only ever send as the account that made the change.
      const { data } = await supabase.auth.getSession();
      if (!data.session || (userId && data.session.user.id !== userId)) return { done: false, refused };

      let rest = change.ops;
      while (rest.length > 0) {
        const result = await send(rest[0]);
        if (result.kind === "retry") return { done: false, refused };
        if (result.kind === "refused") {
          refused = result.message;
          break; // the rest of this change depends on the refused step
        }
        rest = rest.slice(1);
        if (rest.length > 0) await db.outbox.update(change.seq!, { ops: rest });
      }
      await db.outbox.delete(change.seq!);
    }
  });
}
