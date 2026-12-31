import { parseLocal, shiftHours, toLocal } from "./datetime";
import { MODE_LABEL } from "./templates";
import type { ItineraryItem, Transport, Trip } from "./types";

/** Free time is only looked for inside this window each day. */
export const DAY_START = "08:00";
export const DAY_END = "22:00";
/** Shorter breaks between plans are not worth flagging. */
export const MIN_GAP_MINUTES = 120;
/** Transport legs only store a departure time; block this long on the timeline. */
export const TRANSPORT_BLOCK_HOURS = 1;

/** Every date of the trip, "YYYY-MM-DD". */
export function tripDays(startDate: string, endDate: string): string[] {
  const days: string[] = [];
  const d = parseLocal(startDate);
  const end = parseLocal(endDate);
  while (d <= end && days.length < 60) {
    days.push(toLocal(d).slice(0, 10));
    d.setDate(d.getDate() + 1);
  }
  return days;
}

export interface TimelineEntry {
  id: string;
  source: "item" | "transport";
  start: string;
  end: string;
  title: string;
  place: string;
  /** Where you are once this entry is over: the arrival point for a transport leg. */
  endPlace: string;
  isFixed: boolean;
  item?: ItineraryItem;
  transport?: Transport;
}

/** Itinerary items and transport legs starting on `day`, in time order. */
export function dayEntries(trip: Trip, day: string): TimelineEntry[] {
  const items: TimelineEntry[] = trip.itinerary
    .filter((i) => i.startAt.slice(0, 10) === day)
    .map((i) => ({
      id: i.id,
      source: "item",
      start: i.startAt,
      end: i.endAt,
      title: i.title,
      place: i.place,
      endPlace: i.place,
      isFixed: i.isFixed,
      item: i,
    }));
  const legs: TimelineEntry[] = trip.transports
    .filter((t) => t.departAt.slice(0, 10) === day)
    .map((t) => ({
      id: t.id,
      source: "transport",
      start: t.departAt,
      end: shiftHours(t.departAt, TRANSPORT_BLOCK_HOURS),
      title: `${MODE_LABEL[t.mode]} ${[t.from, t.to].filter(Boolean).join(" → ")}`.trim(),
      place: t.from,
      endPlace: t.to || t.from,
      isFixed: true,
      transport: t,
    }));
  // "YYYY-MM-DDTHH:mm" strings sort the same as the times they hold.
  return [...items, ...legs].sort((a, b) => a.start.localeCompare(b.start));
}

export interface Gap {
  start: string;
  end: string;
  minutes: number;
}

const minutesBetween = (a: string, b: string) =>
  Math.round((parseLocal(b).getTime() - parseLocal(a).getTime()) / 60_000);

/** Unplanned stretches of at least `minMinutes` between DAY_START and DAY_END. */
export function findGaps(
  entries: TimelineEntry[],
  day: string,
  minMinutes = MIN_GAP_MINUTES,
): Gap[] {
  const dayEnd = `${day}T${DAY_END}`;
  let cursor = `${day}T${DAY_START}`;
  const gaps: Gap[] = [];
  for (const e of entries) {
    if (cursor >= dayEnd) break;
    if (e.start > cursor) {
      const end = e.start < dayEnd ? e.start : dayEnd;
      gaps.push({ start: cursor, end, minutes: minutesBetween(cursor, end) });
    }
    if (e.end > cursor) cursor = e.end; // overlapping plans just extend the busy block
  }
  if (cursor < dayEnd) gaps.push({ start: cursor, end: dayEnd, minutes: minutesBetween(cursor, dayEnd) });
  return gaps.filter((g) => g.minutes >= minMinutes);
}

/** "3 giờ 30 phút" */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h} giờ`, m && `${m} phút`].filter(Boolean).join(" ") || "0 phút";
}

/** Is the trip happening at `now` (any time on one of its days)? */
export function isOngoing(trip: Pick<Trip, "startDate" | "endDate">, now: number): boolean {
  return (
    now >= parseLocal(trip.startDate).getTime() &&
    now < parseLocal(trip.endDate).getTime() + 86_400_000
  );
}

/** The next planned item (activity or transport leg) after `now`. */
export function nextEntry(trip: Trip, now: number): TimelineEntry | undefined {
  const nowText = toLocal(new Date(now));
  for (const day of tripDays(trip.startDate, trip.endDate)) {
    const next = dayEntries(trip, day).find((e) => e.start > nowText);
    if (next) return next;
  }
  return undefined;
}

/** "Đang đi · Ngày 2/3", "Còn 12 ngày", "Ngày mai" or "Đã đi". */
export function tripStatus(trip: Pick<Trip, "startDate" | "endDate">, now: number): string {
  if (isOngoing(trip, now)) {
    const days = tripDays(trip.startDate, trip.endDate);
    return `Đang đi · Ngày ${days.indexOf(toLocal(new Date(now)).slice(0, 10)) + 1}/${days.length}`;
  }
  const left = Math.ceil((parseLocal(trip.startDate).getTime() - now) / 86_400_000);
  if (left < 1) return "Đã đi";
  return left === 1 ? "Ngày mai" : `Còn ${left} ngày`;
}
