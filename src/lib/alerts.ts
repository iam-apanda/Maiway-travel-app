import { formatRelative, parseLocal, toLocal } from "@/lib/datetime";
import { dayEntries } from "@/lib/itinerary";
import { formatVnd, totalSpent } from "@/lib/money";
import type { Trip } from "@/lib/types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** coral = act now, sun = coming up soon, aqua = good to know (tag tones from the brief). */
export type AlertTone = "coral" | "sun" | "aqua";

export interface TripAlert {
  id: string;
  tone: AlertTone;
  title: string;
  detail: string;
  href: string;
  /** Sort key: when it happens (or happened) */
  at: number;
}

/**
 * Reminders for trips that are not over yet: overdue tasks, tasks due within
 * a day, a trip starting within 3 days, activities starting in the next 3
 * hours, and spending over the budget. Most urgent first.
 */
export function tripAlerts(trips: Trip[], now: number): TripAlert[] {
  if (!now) return [];
  const alerts: TripAlert[] = [];
  for (const trip of trips) {
    if (parseLocal(trip.endDate).getTime() + DAY < now) continue;
    const name = trip.destination || trip.name;
    const base = `/trips/${trip.id}`;

    for (const t of trip.tasks) {
      if (t.done || !t.dueAt) continue;
      const at = parseLocal(t.dueAt).getTime();
      if (at < now)
        alerts.push({ id: t.id, tone: "coral", title: t.text, detail: `${name} · ${formatRelative(t.dueAt, now)}`, href: `${base}?tab=tasks`, at });
      else if (at - now <= DAY)
        alerts.push({ id: t.id, tone: "sun", title: t.text, detail: `${name} · ${formatRelative(t.dueAt, now)}`, href: `${base}?tab=tasks`, at });
    }

    const start = parseLocal(trip.startDate).getTime();
    const days = Math.ceil((start - now) / DAY);
    if (start > now && days <= 3) {
      const left = trip.tasks.filter((t) => !t.done).length;
      alerts.push({
        id: `${trip.id}-start`,
        tone: "aqua",
        title: days <= 1 ? `Ngày mai đi ${name}` : `Còn ${days} ngày nữa tới ${name}`,
        detail: left ? `Còn ${left} việc chưa xong` : "Mọi việc đã xong, chỉ việc lên đường",
        href: `${base}?tab=tasks`,
        at: start,
      });
    }

    const nowText = toLocal(new Date(now));
    const soon = toLocal(new Date(now + 3 * HOUR));
    for (const day of new Set([nowText.slice(0, 10), soon.slice(0, 10)])) {
      for (const e of dayEntries(trip, day)) {
        if (e.start <= nowText || e.start > soon) continue;
        alerts.push({
          id: `${e.id}-soon`,
          tone: "aqua",
          title: `${e.start.slice(11, 16)} · ${e.title}`,
          detail: `${name}${e.place ? ` · ${e.place}` : ""} · ${formatRelative(e.start, now).replace("còn", "bắt đầu sau")}`,
          href: `${base}?tab=plan`,
          at: parseLocal(e.start).getTime(),
        });
      }
    }

    if (trip.budget) {
      const spent = totalSpent(trip.expenses);
      if (spent > trip.budget)
        alerts.push({
          id: `${trip.id}-budget`,
          tone: "coral",
          title: `Bạn đang vượt ngân sách ${name} một chút rồi`,
          detail: `Vượt ${formatVnd(spent - trip.budget)}`,
          href: `${base}?tab=money`,
          at: now,
        });
    }
  }
  const rank: Record<AlertTone, number> = { coral: 0, sun: 1, aqua: 2 };
  return alerts.sort((a, b) => rank[a.tone] - rank[b.tone] || a.at - b.at);
}
