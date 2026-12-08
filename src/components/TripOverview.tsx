"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { SettleCard } from "@/components/ExpensesTab";
import { PinIcon, PlaneIcon } from "@/components/icons";
import { LogoMark } from "@/components/Logo";
import { IconBadge, Pill } from "@/components/ui";
import { formatLongDate, formatShortRange, parseLocal, toLocal } from "@/lib/datetime";
import { dayEntries, isOngoing, tripDays } from "@/lib/itinerary";
import { EXPENSE_CATEGORY_LABEL, SPEND_CATEGORIES, formatVnd, formatVndShort, isSpending, settleUp, totalSpent } from "@/lib/money";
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
        active ? "bg-brand/50 font-semibold text-on-brand dark:bg-brand/25 dark:text-fg" : "text-muted hover:text-accent"
      }`}
    >
      {children}
    </Link>
  );
}

function Sidebar({ trip, footer }: { trip: Trip; footer?: ReactNode }) {
  const tab = (t: string) => `/trips/${trip.id}?tab=${t}`;
  return (
    <nav className="glass sticky top-6 flex w-[240px] shrink-0 flex-col gap-1.5 self-start rounded-3xl px-3.5 py-6">
      <span className="flex items-center gap-2.5 px-2.5 pb-[18px]">
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-[9px] border border-white/85 text-fg shadow-[0_4px_12px_rgba(40,110,112,0.16)]"
          style={{ background: "radial-gradient(120% 100% at 0% 0%, #85CED1 0%, #A9DCDD 40%, #F0EEE9 85%)" }}
        >
          <LogoMark size={26} className="text-[#102a2a]" />
        </span>
        <span className="leading-none whitespace-nowrap">
          <span className="font-script text-[26px] text-fg">Mai</span>
          <span className="text-[17px] font-medium text-accent">way</span>
        </span>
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
    <div className="glass flex flex-col gap-1 rounded-[18px] p-3.5">
      <span className="text-xs text-muted">{label}</span>
      <span className="text-xl font-bold tabular-nums">{value}</span>
    </div>
  );
}

export function TripOverview({
  trip,
  now,
  sidebarFooter,
  children,
}: {
  trip: Trip;
  now: number;
  /** Bottom of the sidebar, e.g. the sign-out button */
  sidebarFooter?: ReactNode;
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
          <section className="hero-card flex flex-[2_1_420px] flex-col gap-3.5 rounded-3xl px-[26px] py-[22px]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-full bg-[var(--hero-chip)] px-2.5 py-1 text-xs font-semibold">{status}</span>
              <div className="flex gap-2">
                <Link
                  href={`/trips/${trip.id}?tab=money`}
                  className="flex h-11 items-center rounded-[14px] bg-white/60 px-3.5 text-sm font-semibold text-on-brand"
                >
                  Thêm khoản chi
                </Link>
                <Link
                  href={`/trips/${trip.id}?tab=plan`}
                  className="flex h-11 items-center rounded-[14px] bg-white px-3.5 text-sm font-bold text-on-brand"
                >
                  + Thêm hoạt động
                </Link>
              </div>
            </div>
            <h1 className="text-[34px] leading-tight font-bold tracking-tight">
              {trip.destination || trip.name} · {formatShortRange(trip.startDate, trip.endDate)}
            </h1>
            {budget ? (
              <div className="flex items-center gap-3">
                <div className="h-2 flex-1 rounded-full bg-[var(--hero-track)]" aria-hidden>
                  <div
                    className={`h-2 rounded-full ${pct > 100 ? "bg-danger" : "bar-brand"}`}
                    style={{ width: `${Math.min(pct, 100)}%` }}
                  />
                </div>
                <span className="text-sm font-semibold">
                  Đã chi {formatVndShort(spent)} / {formatVndShort(budget)}
                </span>
              </div>
            ) : (
              <span className="text-sm font-semibold">
                Đã chi {formatVndShort(spent)} · chưa đặt ngân sách
              </span>
            )}
          </section>

          <div className="grid flex-[1_1_260px] grid-cols-2 gap-3">
            <Kpi label="Ngân sách" value={budget ? formatVnd(budget) : "Chưa đặt"} />
            <Kpi label="Còn lại" value={budget ? formatVnd(budget - spent) : "–"} />
            <Kpi label="Hoạt động" value={String(trip.itinerary.length)} />
            <Kpi label="Chưa tất toán" value={formatVnd(unsettled)} />
          </div>
        </div>

        <div className="flex flex-wrap items-start gap-5">
          <section className="glass-card flex min-w-0 flex-[3_1_420px] flex-col rounded-3xl px-6 py-5">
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
                    {e.isFixed ? <Pill>Cố định</Pill> : <span className="text-xs text-muted">Linh hoạt</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="glass flex min-w-0 flex-[2_1_300px] flex-col gap-3.5 rounded-3xl px-6 py-5">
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
                    <div className="h-2 rounded-full bg-brand/20" aria-hidden>
                      <div
                        className="h-2 rounded-full bg-brand"
                        style={{ width: `${spent ? Math.round((amount / spent) * 100) : 0}%` }}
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
