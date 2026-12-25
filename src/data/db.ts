/** On-device database: a copy of the trips for offline use, and changes not yet on the server. */
import Dexie, { type Table } from "dexie";
import type { Trip } from "@/lib/types";

/** One database write, in a form that can be stored and sent later. */
export type Op =
  | { kind: "insert"; table: string; rows: object[] }
  | { kind: "update"; table: string; id: string; values: object }
  | { kind: "delete"; table: string; column: string; ids: string[] }
  | { kind: "delete-photos"; tripId: string };

/** The writes of one user action, sent in order. */
export interface Change {
  seq?: number;
  ops: Op[];
}

export interface Snapshot {
  key: "trips";
  /** Whose trips these are; another account must never see or send them */
  userId?: string;
  trips: Trip[];
}

class MaiwayDb extends Dexie {
  snapshots!: Table<Snapshot, string>;
  outbox!: Table<Change, number>;

  constructor() {
    super("maiway");
    this.version(1).stores({ snapshots: "key", outbox: "++seq" });
  }
}

export const db = new MaiwayDb();

export async function clearLocalData() {
  await db.transaction("rw", db.snapshots, db.outbox, async () => {
    await db.snapshots.clear();
    await db.outbox.clear();
  });
}
