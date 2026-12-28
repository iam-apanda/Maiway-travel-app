"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import {
  CalendarIcon,
  ChecklistIcon,
  HomeIcon,
  PlusIcon,
  WalletIcon,
} from "@/components/icons";
import { DestinationIcon } from "@/components/DestinationIcon";
import { TripOverview } from "@/components/TripOverview";
import { NotificationsButton, SearchField, SearchResults } from "@/components/HomeHeaderTools";
import { Logo } from "@/components/Logo";
import { SeasonBackground } from "@/components/SceneBackground";
import { Tag } from "@/components/ui";
import { formatVndShort, totalSpent } from "@/lib/money";
import { formatShortRange, parseLocal, toLocal } from "@/lib/datetime";
import { DESTINATION_SHORT, destinationType } from "@/lib/destination";
import { dayEntries, isOngoing, tripDays } from "@/lib/itinerary";
import { cancelJoin } from "@/lib/sharing";
import { useSharing, useTrips } from "@/lib/store";
import { TRAVEL_TYPE_LABEL } from "@/lib/templates";
import type { Trip } from "@/lib/types";
import { useNow } from "@/lib/useNow";

const DAY = 86_400_000;
const shortRange = formatShortRange;

function daysUntil(trip: Trip, now: number) {
  return Math.ceil((parseLocal(trip.startDate).getTime() - now) / DAY);
}

function greeting(now: number) {
  const h = new Date(now).getHours();
  if (h < 11) return "Chào buổi sáng";
  if (h < 14) return "Chào buổi trưa";
  if (h < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

/** The next planned item (activity or transport leg) after `now`. */
function nextEntry(trip: Trip, now: number) {
  const nowText = toLocal(new Date(now));
  for (const day of tripDays(trip.startDate, trip.endDate)) {
    const next = dayEntries(trip, day).find((e) => e.start > nowText);
    if (next) return next;
  }
  return undefined;
}

/* ---------- pieces ---------- */

/** Budget tile (Sunshine card) and plan tile (Soft Mint), as on the Home mock-up. Solid: money never sits on glass. */
function StatTiles({ trip }: { trip: Trip }) {
  const spent = totalSpent(trip.expenses);
  const pct = trip.budget ? Math.round((spent / trip.budget) * 100) : 0;
  const tasksLeft = trip.tasks.filter((t) => !t.done).length;
  return (
    <div className="grid grid-cols-2 gap-3">
      <Link href={`/trips/${trip.id}?tab=money`} className="flex flex-col gap-1.5 rounded-[20px] bg-sun-card p-3.5">
        <span className="truncate text-[13px] font-semibold text-warn">Ngân sách {trip.destination || trip.name}</span>
        <b className="text-[22px] leading-tight tracking-tight">{trip.budget ? `${pct}%` : formatVndShort(spent)}</b>
        {trip.budget ? (
          <span className="h-1.5 rounded-full bg-sun/30" aria-hidden>
            <span className="block h-1.5 rounded-full bg-sun" style={{ width: `${Math.min(pct, 100)}%` }} />
          </span>
        ) : (
          <span className="text-xs text-muted">Đã chi · chưa đặt ngân sách</span>
        )}
      </Link>
      <Link href={`/trips/${trip.id}?tab=tasks`} className="flex flex-col gap-1.5 rounded-[20px] bg-accent-soft p-3.5">
        <span className="text-[13px] font-semibold text-accent">Việc còn lại</span>
        <b className="text-[22px] leading-tight tracking-tight">{tasksLeft} việc</b>
        <span className="text-xs text-muted">
          {trip.itinerary.length} hoạt động · {trip.members.length} người
        </span>
      </Link>
    </div>
  );
}

function statusTag(trip: Trip, now: number) {
  if (isOngoing(trip, now)) return <Tag tone="sun">Đang đi</Tag>;
  const left = daysUntil(trip, now);
  if (left === 1) return <Tag>Ngày mai</Tag>;
  if (left > 1) return <Tag>{left} ngày nữa</Tag>;
  return null;
}

/** Upcoming trip: solid white card with a destination thumbnail and the Aqua → Deep Ocean progress bar. */
function UpcomingCard({ trip, now }: { trip: Trip; now: number }) {
  const ongoing = isOngoing(trip, now);
  const next = nextEntry(trip, now);
  const tasksDone = trip.tasks.filter((t) => t.done).length;
  const pct = trip.tasks.length ? Math.round((tasksDone / trip.tasks.length) * 100) : 0;

  return (
    <Link
      href={`/trips/${trip.id}${ongoing ? "?tab=plan" : ""}`}
      className="card flex items-center gap-3.5 rounded-[20px] p-3 active:scale-[0.99]"
    >
      <DestinationIcon type={destinationType(trip)} size={84} />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-center justify-between gap-2">
          <b className="truncate text-[17px]">{trip.destination || trip.name}</b>
          {statusTag(trip, now)}
        </span>
        <span className="truncate text-[13px] text-muted">
          {next
            ? `Tiếp theo ${next.start.slice(11, 16)} · ${next.title}`
            : `${shortRange(trip.startDate, trip.endDate)} · ${trip.members.length} người · ${
                trip.destination ? trip.name : TRAVEL_TYPE_LABEL[trip.travelType]
              }`}
        </span>
        <span className="flex items-center gap-2">
          <span className="h-1.5 flex-1 rounded-full bg-line" aria-hidden>
            <span className="bar-brand block h-1.5 rounded-full" style={{ width: `${pct}%` }} />
          </span>
          <b className="text-xs">
            Việc {tasksDone}/{trip.tasks.length}
          </b>
        </span>
      </span>
    </Link>
  );
}

function TripRow({ trip, now }: { trip: Trip; now: number }) {
  const overdue = trip.tasks.filter(
    (t) => !t.done && t.dueAt && parseLocal(t.dueAt).getTime() < now,
  ).length;
  const type = destinationType(trip);

  return (
    <Link
      href={`/trips/${trip.id}`}
      className="card flex items-center gap-3.5 rounded-[20px] p-3 active:scale-[0.99]"
    >
      <DestinationIcon type={type} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[17px] font-bold">{trip.destination || trip.name}</p>
        <p className="truncate text-[13px] text-muted">
          {shortRange(trip.startDate, trip.endDate)} · {trip.members.length} người · {DESTINATION_SHORT[type]}
        </p>
      </div>
      {overdue > 0 ? <Tag tone="coral">{overdue} quá hạn</Tag> : statusTag(trip, now)}
    </Link>
  );
}

function NavItem({ href, icon, label, active }: { href: string; icon: ReactNode; label: string; active?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex flex-col items-center gap-[3px] text-xs ${active ? "font-bold text-ocean" : "font-medium text-muted"}`}
    >
      <span className={`flex h-[30px] w-11 items-center justify-center rounded-full ${active ? "bg-brand/20" : ""}`}>
        {icon}
      </span>
      {label}
    </Link>
  );
}

/**
 * Bottom nav: navigation glass, 4 items with labels always shown. The add
 * button floats above it on the right, an Aqua square with radius 18.
 */
function BottomNav({ focus }: { focus?: Trip }) {
  const tripHref = (tab: string) => (focus ? `/trips/${focus.id}?tab=${tab}` : "/trips/new");
  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 mx-auto w-full max-w-md px-4"
    >
      <Link
        href="/trips/new"
        aria-label="Tạo chuyến đi mới"
        className="btn-brand absolute right-5 bottom-[82px] flex size-14 items-center justify-center rounded-[18px] shadow-[0_10px_24px_rgba(53,198,200,0.45)]"
      >
        <PlusIcon />
      </Link>
      <div className="glass-nav grid h-[68px] grid-cols-4 items-center rounded-[22px]">
        <NavItem href="/" icon={<HomeIcon />} label="Chuyến đi" active />
        <NavItem href={tripHref("plan")} icon={<CalendarIcon />} label="Lịch trình" />
        <NavItem href={tripHref("money")} icon={<WalletIcon />} label="Chi phí" />
        <NavItem href={tripHref("tasks")} icon={<ChecklistIcon />} label="Việc" />
      </div>
    </nav>
  );
}

function SettingsLink({ className = "" }: { className?: string }) {
  return (
    <Link href="/settings" className={`flex min-h-11 items-center justify-center text-sm text-muted underline ${className}`}>
      Cài đặt
    </Link>
  );
}

/** Trips this user asked to join and is waiting to be let into. */
function PendingJoins() {
  const mine = useSharing().requests.filter((r) => r.mine);
  if (mine.length === 0) return null;
  return (
    <ul className="mb-[18px] flex flex-col gap-2.5">
      {mine.map((r) => (
        <li key={r.id} className="card flex items-center justify-between gap-3 rounded-[20px] py-2.5 pr-2 pl-4">
          <span className="min-w-0">
            <b className="block truncate">{r.tripName}</b>
            <span className="text-[13px] text-muted">Đang chờ chủ chuyến duyệt</span>
          </span>
          <button
            type="button"
            onClick={() => {
              if (confirm(`Huỷ yêu cầu vào chuyến ${r.tripName}?`)) void cancelJoin(r.id);
            }}
            className="min-h-11 shrink-0 px-3 text-sm font-semibold text-muted"
          >
            Huỷ
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ---------- page ---------- */

export default function Home() {
  const trips = useTrips();
  const now = useNow();
  const [query, setQuery] = useState("");
  const searching = query.trim().length > 0;

  const endOf = (t: Trip) => parseLocal(t.endDate).getTime() + DAY;
  const upcoming = (trips ?? [])
    .filter((t) => endOf(t) >= now)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = (trips ?? [])
    .filter((t) => endOf(t) < now)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  // The trip happening now, else the next one.
  const focus = now ? (upcoming.find((t) => isOngoing(t, now)) ?? upcoming[0]) : undefined;
  const others = upcoming.filter((t) => t !== focus);

  let subtitle = "Lên kế hoạch cho chuyến tiếp theo nhé.";
  if (focus && now) {
    if (isOngoing(focus, now)) {
      const dayNo = tripDays(focus.startDate, focus.endDate).indexOf(toLocal(new Date(now)).slice(0, 10)) + 1;
      subtitle = `Sẵn sàng cho ngày ${dayNo} ở ${focus.destination || focus.name}?`;
    } else {
      subtitle = `Còn ${Math.max(1, daysUntil(focus, now))} ngày nữa tới ${focus.destination || focus.name}.`;
    }
  }

  return (
    // data-wide lets the layout use the full desktop width for the overview.
    <main className="pb-28 lg:pb-8" data-wide={focus ? "" : undefined}>
      {focus && (
        <div className="hidden lg:block">
          <TripOverview
            trip={focus}
            now={now}
            notifications={<NotificationsButton trips={trips ?? []} now={now} />}
            sidebarFooter={
              <div className="flex flex-col gap-1.5">
                <Link
                  href="/trips/new"
                  className="btn-brand flex h-12 items-center justify-center rounded-[14px] text-[15px] font-semibold"
                >
                  + Chuyến đi mới
                </Link>
                <SettingsLink />
              </div>
            }
          >
            <PendingJoins />
            {(others.length > 0 || past.length > 0) && (
              <div className="grid grid-cols-2 gap-5">
                {others.length > 0 && (
                  <section className="flex flex-col gap-2.5">
                    <h2 className="text-lg font-bold">Sắp tới</h2>
                    {others.map((t) => (
                      <TripRow key={t.id} trip={t} now={now} />
                    ))}
                  </section>
                )}
                {past.length > 0 && (
                  <section className="flex flex-col gap-2.5">
                    <h2 className="text-lg font-bold">Đã đi</h2>
                    {past.map((t) => (
                      <TripRow key={t.id} trip={t} now={now} />
                    ))}
                  </section>
                )}
              </div>
            )}
          </TripOverview>
        </div>
      )}

      {/* Phone layout; on desktop the overview above replaces it when there is a trip in focus. */}
      <div className={focus ? "lg:hidden" : undefined}>
        <SeasonBackground />
        {/* The header sits straight on the sky of the picture: Deep Ink text, glass tools. */}
        <header className="relative z-10 mb-6 flex flex-col gap-5 px-1 pt-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center">
              <Logo size={22} />
              <span className="sr-only">Maiway</span>
            </span>
            {trips && <NotificationsButton trips={trips} now={now} />}
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[15px] font-medium">{now ? greeting(now) : "Xin chào"},</span>
            <h1 className="text-[30px] leading-[1.15] font-extrabold tracking-[-0.025em]">Mình đi đâu tiếp nhỉ?</h1>
            <span className="text-sm font-medium">{subtitle}</span>
          </div>
          {trips && trips.length > 0 && <SearchField value={query} onChange={setQuery} />}
        </header>

        <PendingJoins />
        {trips === null ? (
          <p className="font-medium">Đang tải…</p>
        ) : searching ? (
          <div className="glass-panel rounded-[28px] p-2.5">
            <SearchResults trips={trips} query={query} />
          </div>
        ) : trips.length === 0 ? (
          <div className="glass-1 rounded-3xl p-8 text-center">
            <p className="font-semibold">Chưa có chuyến đi nào</p>
            <p className="serif mt-1 text-lg text-accent">Thế giới đang chờ. Mình đi đâu nhỉ?</p>
            <p className="mt-1 text-sm text-muted">
              Tạo chuyến đầu tiên, app sẽ tự lập danh sách đồ cần mang và việc cần làm.
            </p>
            <Link
              href="/trips/new"
              className="btn-brand mt-4 inline-flex h-12 items-center rounded-[14px] px-5 text-[15px] font-semibold"
            >
              Tạo chuyến đi
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {focus && (
              <section className="glass-panel flex flex-col gap-2.5 rounded-[28px] p-2.5">
                <h2 className="px-1 text-lg font-bold">{isOngoing(focus, now) ? "Chuyến đang đi" : "Chuyến sắp tới"}</h2>
                <UpcomingCard trip={focus} now={now} />
                <StatTiles trip={focus} />
              </section>
            )}

            {others.length > 0 && (
              <section className="glass-panel flex flex-col gap-2.5 rounded-[28px] p-2.5">
                <h2 className="px-1 text-lg font-bold">Sắp tới</h2>
                {others.map((t) => (
                  <TripRow key={t.id} trip={t} now={now} />
                ))}
              </section>
            )}

            {past.length > 0 && (
              <section className="glass-panel flex flex-col gap-2.5 rounded-[28px] p-2.5">
                <h2 className="px-1 text-lg font-bold">Đã đi</h2>
                {past.map((t) => (
                  <TripRow key={t.id} trip={t} now={now} />
                ))}
              </section>
            )}
          </div>
        )}
        <SettingsLink className="glass-1 mx-auto mt-6 w-fit rounded-full px-5" />
      </div>
      <div className={focus ? "lg:hidden" : undefined}>
        <BottomNav focus={focus} />
      </div>
    </main>
  );
}
