import { shiftHours } from "./datetime";
import {
  BASE_PACKING,
  GENERAL_TASKS,
  TAG_PACKING,
  TRANSPORT_TASKS,
  type TaskTemplate,
} from "./templates";
import type {
  PackingCategory,
  PackingItem,
  Task,
  Transport,
  TripTag,
} from "./types";

/**
 * UUID v4. Built from crypto.getRandomValues because crypto.randomUUID is
 * unavailable on plain http (e.g. opening the dev server from a phone).
 * Ids are made on the device so new rows show instantly, before Supabase answers.
 */
export function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function buildPacking(tags: TripTag[]): PackingItem[] {
  const seen = new Set<string>();
  const items: PackingItem[] = [];
  for (const template of [BASE_PACKING, ...tags.map((t) => TAG_PACKING[t])]) {
    for (const [category, texts] of Object.entries(template)) {
      for (const text of texts ?? []) {
        if (seen.has(text)) continue;
        seen.add(text);
        items.push({
          id: newId(),
          text,
          category: category as PackingCategory,
          done: false,
        });
      }
    }
  }
  return items;
}

function fromTemplate(
  t: TaskTemplate,
  anchor: string,
  abroad: boolean,
  transportId?: string,
): Task {
  const hours = abroad && t.abroadHoursBefore ? t.abroadHoursBefore : t.hoursBefore;
  return {
    id: newId(),
    text: t.text,
    dueAt: shiftHours(anchor, -hours),
    done: false,
    details: t.details,
    transportId,
  };
}

export function buildTransportTasks(transport: Transport, abroad: boolean): Task[] {
  const route = [transport.from, transport.to].filter(Boolean).join(" → ");
  return TRANSPORT_TASKS[transport.mode].map((t) => {
    const task = fromTemplate(t, transport.departAt, abroad, transport.id);
    return route ? { ...task, text: `${task.text} (${route})` } : task;
  });
}

export function buildGeneralTasks(startDate: string): Task[] {
  return GENERAL_TASKS.map((t) => fromTemplate(t, `${startDate}T09:00`, false));
}

/** Packing items for kinds added to an existing trip, skipping anything already on the list. */
export function buildTagPacking(tags: TripTag[], existing: PackingItem[]): PackingItem[] {
  const seen = new Set(existing.map((p) => p.text));
  const items: PackingItem[] = [];
  for (const tag of tags) {
    for (const [category, texts] of Object.entries(TAG_PACKING[tag])) {
      for (const text of texts ?? []) {
        if (seen.has(text)) continue;
        seen.add(text);
        items.push({ id: newId(), text, category: category as PackingCategory, done: false });
      }
    }
  }
  return items;
}

/**
 * Packing list from a saved personal list: its items, plus the built-in items
 * for any kind the new trip has that the saved list was not made for.
 */
export function buildPackingFrom(
  saved: { tags: TripTag[]; items: { text: string; category: PackingCategory }[] },
  tags: TripTag[],
): PackingItem[] {
  const items = saved.items.map((i) => ({ id: newId(), text: i.text, category: i.category, done: false }));
  const extra = tags.filter((t) => !saved.tags.includes(t));
  return [...items, ...buildTagPacking(extra, items)];
}
