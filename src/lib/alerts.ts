import { formatRelative, parseLocal, toLocal } from "@/lib/datetime";
import { dayEntries } from "@/lib/itinerary";
import { expenseTitle, formatVnd, totalSpent } from "@/lib/money";
import type { ExpenseRequest, Notice, NoticeKind, Sharing } from "@/lib/store";
import type { Expense, Trip } from "@/lib/types";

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
  /** Replaces the tone's usual tag text */
  label?: string;
  /** Set for something that happened to the user; opening it clears it */
  noticeId?: string;
}

const NOTICE_TEXT: Record<NoticeKind, (trip: string, n: Notice) => [title: string, detail: string]> = {
  join_approved: (t) => [`Bạn đã vào chuyến ${t}`, "Chủ chuyến đã duyệt yêu cầu của bạn"],
  join_rejected: (t) => [`Yêu cầu vào chuyến ${t} bị từ chối`, "Hãy liên hệ chủ chuyến nếu có nhầm lẫn"],
  edit_granted: (t) => [`Bạn được sửa chuyến ${t}`, "Lịch trình, chi phí và việc cần làm"],
  edit_declined: (t) => [`Chưa được sửa chuyến ${t}`, "Chủ chuyến từ chối yêu cầu; bạn vẫn xem được chuyến"],
  edit_revoked: (t) => [`Bạn không còn quyền sửa chuyến ${t}`, "Bạn vẫn xem được chuyến và thêm ảnh"],
  removed: (t) => [`Bạn không còn trong chuyến ${t}`, "Chủ chuyến đã xoá bạn khỏi chuyến"],
  owner_received: (t, n) => [`Bạn là chủ chuyến ${t}`, `${n.actor ?? "Chủ chuyến trước"} đã trao quyền cho bạn`],
  member_left: (t, n) => [`${n.actor ?? "Một người"} đã rời chuyến ${t}`, "Các khoản chi và ảnh của họ vẫn được giữ"],
  photo_deleted: (t, n) => [
    n.detail === "1" ? "Ảnh của bạn đã được xoá bởi chủ chuyến" : `${n.detail} ảnh của bạn đã được xoá bởi chủ chuyến`,
    t,
  ],
  task_assigned: (t, n) => [`Bạn phụ trách: ${n.detail}`, `${n.actor ?? "Chủ chuyến"} giao cho bạn · ${t}`],
  expense_approved: (t, n) => [`Đã được duyệt: ${n.detail}`, `Chủ chuyến đồng ý thay đổi khoản chi này · ${t}`],
  expense_declined: (t, n) => [`Không được duyệt: ${n.detail}`, `Chủ chuyến giữ nguyên khoản chi này · ${t}`],
  task_nudge: (t, n) => [`${n.actor ?? "Có người"} giục bạn: ${n.detail}`, t],
};

/** The trip tab a notice opens; the others are about your place in the trip. */
const NOTICE_TAB: Partial<Record<NoticeKind, string>> = {
  task_assigned: "tasks",
  task_nudge: "tasks",
  photo_deleted: "photos",
  member_left: "info",
  expense_approved: "money",
  expense_declined: "money",
};

/** News about your own place in a trip: only the latest still holds. */
export const isPlaceNotice = (n: Notice) => !(n.kind in NOTICE_TAB);

/** "Lan xin xoá khoản “Ăn tối”", or who they want taken out of its split. */
export function requestText(trip: Trip, r: ExpenseRequest, expense: Expense): string {
  const who = trip.members.find((m) => m.accountId === r.requestedBy)?.name ?? "Một thành viên cũ";
  const title = expenseTitle(trip, expense);
  if (!r.removeMembers) return `${who} xin xoá khoản “${title}”`;
  const out = trip.members.filter((m) => r.removeMembers?.includes(m.id)).map((m) => m.name);
  return `${who} xin bỏ ${out.join(", ")} khỏi khoản “${title}”`;
}

/** Requests waiting for this user's answer, then what others did that affects them. */
export function sharingAlerts(sharing: Sharing, trips: Trip[]): TripAlert[] {
  const ask = { tone: "sun" as const, label: "Chờ duyệt", at: 0 };
  return [
    ...sharing.requests
      .filter((r) => !r.mine)
      .map((r) => ({
        ...ask,
        id: r.id,
        title: `${r.name} xin vào chuyến ${r.tripName}`,
        detail: r.email,
        href: `/trips/${r.tripId}?tab=info`,
      })),
    ...trips
      .filter((t) => t.role === "owner")
      .flatMap((t) =>
        t.members
          .filter((m) => m.wantsEdit)
          .map((m) => ({
            ...ask,
            id: `${m.id}-edit`,
            title: `${m.name} xin quyền sửa`,
            detail: t.destination || t.name,
            href: `/trips/${t.id}?tab=info`,
          })),
      ),
    ...sharing.expenseRequests.flatMap((r) => {
      const trip = trips.find((t) => t.id === r.tripId && t.role === "owner");
      const expense = trip?.expenses.find((e) => e.id === r.expenseId);
      if (!trip || !expense) return [];
      return {
        ...ask,
        id: r.id,
        title: requestText(trip, r, expense),
        detail: trip.destination || trip.name,
        href: `/trips/${trip.id}?tab=money`,
      };
    }),
    ...sharing.notices
      // Newest first: only the latest news about your place in a trip still holds.
      .filter(
        (n, i, all) =>
          n.kind in NOTICE_TEXT &&
          (!isPlaceNotice(n) || all.findIndex((x) => x.tripId === n.tripId && isPlaceNotice(x)) === i),
      )
      .map((n) => {
        const [title, detail] = NOTICE_TEXT[n.kind](n.tripName, n);
        const nudge = n.kind === "task_nudge";
        const tab = NOTICE_TAB[n.kind] ? `?tab=${NOTICE_TAB[n.kind]}` : "";
        const inTrip = trips.some((t) => t.id === n.tripId);
        return {
          id: n.id,
          noticeId: n.id,
          tone: nudge ? ("sun" as const) : ("aqua" as const),
          label: nudge ? "Giục" : "Mới",
          at: 0,
          title,
          detail,
          href: inTrip ? `/trips/${n.tripId}${tab}` : "/",
        };
      }),
  ];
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
