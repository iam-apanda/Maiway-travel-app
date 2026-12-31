"use client";

import Link from "next/link";
import { type CSSProperties, type ReactNode, useState } from "react";
import {
  CalendarIcon,
  ChecklistIcon,
  HomeIcon,
  PlusIcon,
  WalletIcon,
} from "@/components/icons";
import { DesktopShell } from "@/components/DesktopShell";
import { DestinationIcon } from "@/components/DestinationIcon";
import { TripOverview } from "@/components/TripOverview";
import { NotificationsButton, SearchField, SearchResults } from "@/components/HomeHeaderTools";
import { Logo } from "@/components/Logo";
import { DestinationPicture, SeasonBackground } from "@/components/SceneBackground";
import { PlaceTag, Tag } from "@/components/ui";
import { formatVndShort, totalSpent } from "@/lib/money";
import { formatShortRange, parseLocal, toLocal } from "@/lib/datetime";
import { DESTINATION_ACCENT, DESTINATION_SHORT, type DestinationType, destinationType } from "@/lib/destination";
import { isOngoing, nextEntry, tripDays, tripStatus } from "@/lib/itinerary";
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

const placeStyle = (type: DestinationType) => ({ "--place": DESTINATION_ACCENT[type] }) as CSSProperties;

/** Upcoming trip on phones: its place fills the card, with the name and tasks on clear glass. */
function UpcomingCard({ trip, now }: { trip: Trip; now: number }) {
  const type = destinationType(trip);
  const next = nextEntry(trip, now);
  const tasksDone = trip.tasks.filter((t) => t.done).length;
  const pct = trip.tasks.length ? Math.round((tasksDone / trip.tasks.length) * 100) : 0;

  return (
    <Link
      href={`/trips/${trip.id}`}
      style={placeStyle(type)}
      className="relative flex h-[300px] flex-col items-start justify-between overflow-hidden rounded-[28px] p-2.5 shadow-[0_8px_32px_rgba(22,90,100,0.14)] active:scale-[0.99]"
    >
      <DestinationPicture type={type} className="object-[50%_74%]" />
      <span className="relative flex p-1">
        <PlaceTag>{tripStatus(trip, now)}</PlaceTag>
      </span>
      <span className="flex w-full flex-col gap-1 rounded-[20px] px-3.5 py-3 glass-clear">
        <b className="truncate text-[22px] leading-7 font-extrabold">{trip.destination || trip.name}</b>
        <span className="truncate text-[13px] text-muted">
          {next && isOngoing(trip, now)
            ? `Tiếp theo ${next.start.slice(11, 16)} · ${next.title}`
            : `${shortRange(trip.startDate, trip.endDate)} · ${trip.members.length} người · ${
                trip.destination ? trip.name : TRAVEL_TYPE_LABEL[trip.travelType]
              }`}
        </span>
        <span className="mt-0.5 flex items-center gap-2">
          <span className="h-1.5 flex-1 rounded-full bg-line" aria-hidden>
            <span className="block h-1.5 rounded-full bg-ocean" style={{ width: `${pct}%` }} />
          </span>
          <b className="text-xs">
            Việc {tasksDone}/{trip.tasks.length}
          </b>
        </span>
      </span>
    </Link>
  );
}

/** A trip in a list: a picture tile on phones, a white row on desktop. */
function TripRow({ trip, now }: { trip: Trip; now: number }) {
  const overdue = trip.tasks.filter(
    (t) => !t.done && t.dueAt && parseLocal(t.dueAt).getTime() < now,
  ).length;
  const type = destinationType(trip);
  const name = trip.destination || trip.name;
  const range = shortRange(trip.startDate, trip.endDate);

  return (
    <Link
      href={`/trips/${trip.id}`}
      style={placeStyle(type)}
      className="active:scale-[0.99] max-lg:relative max-lg:flex max-lg:h-[200px] max-lg:flex-col max-lg:items-start max-lg:justify-between max-lg:overflow-hidden max-lg:rounded-[22px] max-lg:p-2 max-lg:odd:last:col-span-2 lg:flex lg:items-center lg:gap-3.5 lg:rounded-[20px] lg:p-3 lg:card"
    >
      <span className="contents lg:hidden">
        <DestinationPicture type={type} className="object-[50%_84%]" />
        <span className="relative flex p-0.5">
          {overdue > 0 ? <Tag tone="coral">{overdue} quá hạn</Tag> : <PlaceTag>{tripStatus(trip, now)}</PlaceTag>}
        </span>
        <span className="block w-full rounded-2xl px-3 py-2 glass-clear">
          <b className="block truncate text-[17px] leading-6">{name}</b>
          <span className="block truncate text-[13px] text-muted">{range}</span>
        </span>
      </span>
      <span className="hidden lg:contents">
        <DestinationIcon type={type} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-bold">{name}</span>
          <span className="block truncate text-[13px] text-muted">
            {range} · {trip.members.length} người · {DESTINATION_SHORT[type]}
          </span>
        </span>
        {overdue > 0 ? <Tag tone="coral">{overdue} quá hạn</Tag> : statusTag(trip, now)}
      </span>
    </Link>
  );
}

function TripGroup({ title, trips, now, alone }: { title: string; trips: Trip[]; now: number; alone: boolean }) {
  if (trips.length === 0) return null;
  return (
    <section className="glass-panel flex min-w-0 flex-col gap-2.5 rounded-[28px] p-2.5 lg:flex-1 lg:p-4">
      <h2 className="px-1 text-lg font-bold">{title}</h2>
      <div className={`grid grid-cols-2 gap-2.5 ${alone ? "" : "lg:grid-cols-1"}`}>
        {trips.map((t) => (
          <TripRow key={t.id} trip={t} now={now} />
        ))}
      </div>
    </section>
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
    <DesktopShell active="home">
      <main className="pb-28 lg:pb-2">
        <SeasonBackground />
        {/* The header sits straight on the sky of the picture: Deep Ink text, glass tools. */}
        <header className="relative z-10 mb-6 flex flex-col gap-5 px-1 pt-2 lg:mb-5 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
          <div className="flex items-center justify-between lg:hidden">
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
          <div className="flex items-center gap-3 lg:w-[420px]">
            {trips && trips.length > 0 && (
              <div className="min-w-0 flex-1">
                <SearchField value={query} onChange={setQuery} />
              </div>
            )}
            {trips && (
              <div className="ml-auto hidden lg:block">
                <NotificationsButton trips={trips} now={now} />
              </div>
            )}
          </div>
        </header>

        <PendingJoins />
        {trips === null ? (
          <p className="font-medium">Đang tải…</p>
        ) : searching ? (
          <div className="glass-panel rounded-[28px] p-2.5 lg:p-4">
            <SearchResults trips={trips} query={query} />
          </div>
        ) : trips.length === 0 ? (
          <div className="glass-1 rounded-3xl p-8 text-center lg:py-16">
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
          <div className="flex flex-col gap-4 lg:gap-5">
            {focus && (
              <>
                <section className="flex flex-col gap-2.5 lg:hidden">
                  <h2 className="sr-only">{isOngoing(focus, now) ? "Chuyến đang đi" : "Chuyến sắp tới"}</h2>
                  <UpcomingCard trip={focus} now={now} />
                  <StatTiles trip={focus} />
                </section>
                <div className="hidden lg:block">
                  <TripOverview trip={focus} now={now} />
                </div>
              </>
            )}

            {/* Side by side on desktop; one group alone takes the whole row, in two columns. */}
            <div className="flex flex-col gap-4 empty:hidden lg:flex-row lg:items-start lg:gap-5">
              <TripGroup title="Sắp tới" trips={others} now={now} alone={past.length === 0} />
              <TripGroup title="Đã đi" trips={past} now={now} alone={others.length === 0} />
            </div>
          </div>
        )}
        <SettingsLink className="glass-1 mx-auto mt-6 w-fit rounded-full px-5 lg:hidden" />
        <div className="lg:hidden">
          <BottomNav focus={focus} />
        </div>
      </main>
    </DesktopShell>
  );
}
