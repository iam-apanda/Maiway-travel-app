"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { SettleCard } from "@/components/ExpensesTab";
import { ChevronRight, PencilIcon, PinIcon, PlaneIcon } from "@/components/icons";
import { AppIcon, Wordmark } from "@/components/Logo";
import { IconBadge, Tag } from "@/components/ui";
import { formatLongDate, formatShortRange, parseLocal, toLocal } from "@/lib/datetime";
import { dayEntries, isOngoing, tripDays } from "@/lib/itinerary";
import { EXPENSE_CATEGORY_COLOR, EXPENSE_CATEGORY_LABEL, SPEND_CATEGORIES, formatVnd, formatVndShort, isSpending, settleUp, totalSpent } from "@/lib/money";
import { useExpensesReady } from "@/lib/store";
import type { Trip } from "@/lib/types";

/**
 * Desktop overview of the trip in focus ("Web · Tổng quan chuyến đi" in the
 * design): sidebar, trip header with key figures, the day's schedule and
 * spending by category. Shown on large screens only; phones keep the home list.
 */

function SideLink({ href, active, children }: { href: string; active?: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-[14px] px-3 py-2.5 text-sm transition-colors ${
        active ? "bg-brand/20 font-bold text-ocean" : "font-medium text-muted hover:text-accent"
      }`}
    >
      {children}
    </Link>
  );
}

function Sidebar({ trip, footer }: { trip: Trip; footer?: ReactNode }) {
  const tab = (t: string) => `/trips/${trip.id}?tab=${t}`;
  return (
    <nav className="glass-nav sticky top-6 flex w-[240px] shrink-0 flex-col gap-1.5 self-start rounded-3xl px-3.5 py-6">
      <span className="flex items-center gap-2.5 px-2.5 pb-[18px]">
        <AppIcon size={36} />
        <Wordmark size={28} />
        <span className="sr-only">Maiway</span>
      </span>
      <SideLink href="/" active>
        Chuyến đi
      </SideLink>
      <SideLink href={tab("plan")}>Lịch trình</SideLink>
      <SideLink href={tab("money")}>Chi phí</SideLink>
      <SideLink href={tab("info")}>Thành viên</SideLink>
      {footer && <div className="mt-auto pt-6">{footer}</div>}
    </nav>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="card flex flex-col gap-1 rounded-[20px] p-3.5">
      <span className="text-xs text-muted">{label}</span>
      <span className="text-xl font-bold tabular-nums">{value}</span>
    </div>
  );
}

export function TripOverview({
  trip,
  now,
  sidebarFooter,
  notifications,
  children,
}: {
  trip: Trip;
  now: number;
  /** Bottom of the sidebar, e.g. the sign-out button */
  sidebarFooter?: ReactNode;
  /** The notifications bell */
  notifications?: ReactNode;
  /** Shown under the overview, e.g. the other trips */
  children?: ReactNode;
}) {
  const expensesReady = useExpensesReady();
  const days = tripDays(trip.startDate, trip.endDate);
  const today = now ? toLocal(new Date(now)).slice(0, 10) : "";
  const ongoing = now > 0 && isOngoing(trip, now);
  const day = days.includes(today) ? today : days[0];
  const dayNo = days.indexOf(day) + 1;
  const entries = dayEntries(trip, day);

  const left = now ? Math.ceil((parseLocal(trip.startDate).getTime() - now) / 86_400_000) : 0;
  const status = ongoing
    ? `Đang diễn ra · Ngày ${dayNo}/${days.length}`
    : left > 1
      ? `Còn ${left} ngày`
      : left === 1
        ? "Ngày mai"
        : `${days.length} ngày`;

  const spent = totalSpent(trip.expenses);
  const budget = trip.budget;
  const pct = budget ? Math.round((spent / budget) * 100) : 0;
  const spending = trip.expenses.filter(isSpending);
  const unsettled = settleUp(trip.members, trip.expenses).reduce((s, t) => s + t.amount, 0);
  const categories = SPEND_CATEGORIES.map((c) => ({
    c,
    amount: spending.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0),
  }));

  return (
    <div className="flex items-start gap-6">
      <Sidebar trip={trip} footer={sidebarFooter} />

      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex flex-wrap items-stretch gap-5">
          {/* Editorial card: ocean gradient deep at the top, so the status and the outline buttons
              read in white; the trip name sits on a level-1 glass panel in Deep Ink at the light end. */}
          <section className="bg-ocean-deep flex min-h-[250px] flex-[2_1_420px] flex-col justify-between gap-6 rounded-3xl p-3.5 shadow-[0_8px_32px_rgba(22,90,100,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-3 px-1.5 pt-1 text-white">
              <span className="rounded-lg bg-black/15 px-2.5 py-1 text-xs font-semibold">{status}</span>
              <div className="flex flex-wrap gap-2">
                {trip.role === "owner" && (
                  <Link
                    href={`/trips/${trip.id}?tab=info&edit=1`}
                    className="flex h-11 items-center border border-white/60 transition hover:bg-white/15 focus-visible:outline-white gap-1.5 rounded-[14px] px-3.5 text-sm font-semibold"
                  >
                    <PencilIcon size={16} />
                    Sửa chuyến đi
                  </Link>
                )}
                {trip.role !== "member" && (
                  <>
                    <Link
                      href={`/trips/${trip.id}?tab=money`}
                      className="flex h-11 items-center border border-white/60 transition hover:bg-white/15 focus-visible:outline-white rounded-[14px] px-3.5 text-sm font-semibold"
                    >
                      Thêm khoản chi
                    </Link>
                    <Link
                      href={`/trips/${trip.id}?tab=plan`}
                      className="flex h-11 items-center rounded-[14px] bg-white px-3.5 text-sm font-bold text-fg transition hover:bg-white/90 focus-visible:outline-white"
                    >
                      + Thêm hoạt động
                    </Link>
                  </>
                )}
                {notifications}
              </div>
            </div>
            {/* The whole panel opens the itinerary, where every activity can be edited. */}
            <Link
              href={`/trips/${trip.id}?tab=plan`}
              className="glass-1 flex flex-col gap-2 rounded-[18px] px-[18px] py-3.5 text-fg transition hover:bg-white/95 focus-visible:outline-2 focus-visible:outline-white"
            >
              <div className="flex items-start justify-between gap-3">
                <h1 className="text-[28px] leading-tight font-extrabold">
                  {trip.destination || trip.name} · {formatShortRange(trip.startDate, trip.endDate)}
                </h1>
                <span className="mt-1.5 flex shrink-0 items-center gap-1 rounded-lg bg-brand/15 px-2.5 py-1 text-[13px] font-semibold text-accent">
                  {trip.role === "member" ? "Xem lịch trình" : "Xem & sửa lịch trình"}
                  <ChevronRight size={14} />
                </span>
              </div>
              {budget ? (
                <div className="flex items-center gap-3">
                  <div className="h-2 flex-1 rounded-full bg-line" aria-hidden>
                    <div
                      className={`h-2 rounded-full ${pct > 100 ? "bg-coral" : "bar-brand"}`}
                      style={{ width: `${Math.min(pct, 100)}%` }}
                    />
                  </div>
                  <span className="text-sm font-semibold">
                    Đã chi {formatVndShort(spent)} / {formatVndShort(budget)}
                  </span>
                </div>
              ) : (
                <span className="text-sm font-semibold">Đã chi {formatVndShort(spent)} · chưa đặt ngân sách</span>
              )}
            </Link>
          </section>

          <div className="grid flex-[1_1_260px] grid-cols-2 gap-3">
            <Kpi label="Ngân sách" value={budget ? formatVnd(budget) : "Chưa đặt"} />
            <Kpi label="Còn lại" value={budget ? formatVnd(budget - spent) : "–"} />
            <Kpi label="Hoạt động" value={String(trip.itinerary.length)} />
            <Kpi label="Chưa tất toán" value={formatVnd(unsettled)} />
          </div>
        </div>

        <div className="flex flex-wrap items-start gap-5">
          <section className="card flex min-w-0 flex-[3_1_420px] flex-col rounded-3xl px-6 py-5">
            <h2 className="mb-2 text-[17px] font-bold">
              Ngày {dayNo} · {formatLongDate(day)}
            </h2>
            {entries.length === 0 ? (
              <p className="border-t border-line py-3 text-sm text-muted">
                Chưa có hoạt động nào.{" "}
                <Link href={`/trips/${trip.id}?tab=plan`} className="font-semibold text-accent">
                  Lên lịch trình
                </Link>
              </p>
            ) : (
              <ul>
                {entries.map((e) => (
                  <li
                    key={e.id}
                    className="grid grid-cols-[56px_36px_1fr_auto] items-center gap-3.5 border-t border-line py-3"
                  >
                    <span className="text-sm font-bold text-accent tabular-nums">{e.start.slice(11, 16)}</span>
                    <IconBadge>{e.source === "transport" ? <PlaneIcon /> : <PinIcon />}</IconBadge>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-[15px] font-semibold">{e.title}</span>
                      <span className="truncate text-[13px] text-muted">
                        {[
                          `${e.start.slice(11, 16)}–${e.end.slice(11, 16)}`,
                          e.place,
                          e.item?.note,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </div>
                    {e.isFixed ? <Tag>Cố định</Tag> : <Tag tone="neutral">Linh hoạt</Tag>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card flex min-w-0 flex-[2_1_300px] flex-col gap-3.5 rounded-3xl px-6 py-5">
            <h2 className="text-[17px] font-bold">Chi phí theo hạng mục</h2>
            {!expensesReady ? (
              <p className="text-sm text-muted">
                Chạy <code>supabase/003_expenses.sql</code> trong Supabase để bật Chi phí.
              </p>
            ) : (
              <>
                {categories.map(({ c, amount }) => (
                  <div key={c} className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-sm">
                      <span>{EXPENSE_CATEGORY_LABEL[c]}</span>
                      <span className="font-semibold tabular-nums">{formatVndShort(amount)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-line" aria-hidden>
                      <div
                        className="h-2 rounded-full"
                        style={{
                          width: `${spent ? Math.round((amount / spent) * 100) : 0}%`,
                          background: EXPENSE_CATEGORY_COLOR[c],
                        }}
                      />
                    </div>
                  </div>
                ))}
                {trip.members.length > 1 && (
                  <SettleCard trip={trip} className="border-t border-line pt-3" />
                )}
              </>
            )}
          </section>
        </div>

        {children}
      </div>
    </div>
  );
}
