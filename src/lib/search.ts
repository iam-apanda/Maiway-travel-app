import { EXPENSE_CATEGORY_LABEL, formatVnd } from "@/lib/money";
import type { Trip } from "@/lib/types";

/** Lower case without Vietnamese accents, so "da lat" finds "Đà Lạt". */
export function fold(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .trim();
}

export type SearchKind = "trip" | "activity" | "task" | "packing" | "expense";

export interface SearchResult {
  id: string;
  kind: SearchKind;
  title: string;
  /** Trip name and a detail, e.g. the time or the amount */
  detail: string;
  href: string;
}

export const SEARCH_KIND_LABEL: Record<SearchKind, string> = {
  trip: "Chuyến đi",
  activity: "Hoạt động",
  task: "Việc",
  packing: "Đồ mang",
  expense: "Chi phí",
};

const MAX_RESULTS = 30;

/**
 * Finds trips, activities, tasks, packing items and expenses whose text holds
 * every word of the query (accents ignored). Trips come first, then the rest
 * in trip order.
 */
export function searchTrips(trips: Trip[], query: string): SearchResult[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const hit = (...fields: (string | undefined)[]) => {
    const text = fold(fields.filter(Boolean).join(" "));
    return words.every((w) => text.includes(w));
  };

  const results: SearchResult[] = [];
  for (const trip of trips) {
    const tripName = trip.destination || trip.name;
    const base = `/trips/${trip.id}`;
    if (hit(trip.name, trip.destination)) {
      results.push({ id: trip.id, kind: "trip", title: tripName, detail: trip.name, href: base });
    }
    for (const i of trip.itinerary) {
      if (hit(i.title, i.place, i.note))
        results.push({
          id: i.id,
          kind: "activity",
          title: i.title,
          detail: `${tripName} · ${i.startAt.slice(8, 10)}/${i.startAt.slice(5, 7)} ${i.startAt.slice(11, 16)}${i.place ? ` · ${i.place}` : ""}`,
          href: `${base}?tab=plan`,
        });
    }
    for (const t of trip.tasks) {
      if (hit(t.text, ...(t.details ?? [])))
        results.push({
          id: t.id,
          kind: "task",
          title: t.text,
          detail: `${tripName} · ${t.done ? "đã xong" : "chưa xong"}`,
          href: `${base}?tab=tasks`,
        });
    }
    for (const p of trip.packing) {
      if (hit(p.text))
        results.push({
          id: p.id,
          kind: "packing",
          title: p.text,
          detail: `${tripName} · ${p.done ? "đã soạn" : "chưa soạn"}`,
          href: `${base}?tab=packing`,
        });
    }
    for (const e of trip.expenses) {
      if (e.category !== "settle" && hit(e.title, EXPENSE_CATEGORY_LABEL[e.category]))
        results.push({
          id: e.id,
          kind: "expense",
          title: e.title,
          detail: `${tripName} · ${formatVnd(e.amount)}`,
          href: `${base}?tab=money`,
        });
    }
  }
  // Trips first, keeping the trip order for everything else.
  return [...results.filter((r) => r.kind === "trip"), ...results.filter((r) => r.kind !== "trip")].slice(
    0,
    MAX_RESULTS,
  );
}
