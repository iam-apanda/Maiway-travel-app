"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import {
  CalendarIcon,
  ChecklistIcon,
  ChevronRight,
  ClockIcon,
  HomeIcon,
  PlusIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/icons";
import { DestinationIcon } from "@/components/DestinationIcon";
import { PhoneLoginButton } from "@/components/PhoneLoginButton";
import { TripOverview } from "@/components/TripOverview";
import { IconBadge, Pill } from "@/components/ui";
import { formatShortRange, parseLocal, toLocal } from "@/lib/datetime";
import { DESTINATION_SHORT, destinationType } from "@/lib/destination";
import { dayEntries, isOngoing, tripDays } from "@/lib/itinerary";
import { resetStore, useTrips } from "@/lib/store";
import { TRAVEL_TYPE_LABEL } from "@/lib/templates";
import type { Trip } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { createClient } from "@/utils/supabase/client";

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

function StatTile({ icon, value, label }: { icon: ReactNode; value: ReactNode; label: string }) {
  return (
    <div className="glass flex flex-col gap-2 rounded-[18px] p-3">
      <IconBadge size={32}>{icon}</IconBadge>
      <span className="text-xl font-bold">{value}</span>
      <span className="text-xs text-muted">{label}</span>
    </div>
  );
}

function HeroCard({ trip, now }: { trip: Trip; now: number }) {
  const ongoing = isOngoing(trip, now);
  const next = nextEntry(trip, now);
  const tasksDone = trip.tasks.filter((t) => t.done).length;
  const pct = trip.tasks.length ? Math.round((tasksDone / trip.tasks.length) * 100) : 0;
  const left = daysUntil(trip, now);
  const status = ongoing ? "Đang diễn ra" : left <= 1 ? "Ngày mai" : `Còn ${left} ngày`;

  return (
    <Link
      href={`/trips/${trip.id}${ongoing ? "?tab=plan" : ""}`}
      className="hero-card flex flex-col gap-3 rounded-3xl px-5 py-[18px] active:scale-[0.99]"
    >
      <div className="flex items-center justify-between">
        <span className="hero-glass rounded-lg px-2.5 py-1 text-xs font-semibold">
          {status} · {shortRange(trip.startDate, trip.endDate)}
        </span>
        <span className="flex size-9 items-center justify-center rounded-full bg-white text-ocean">
          <ChevronRight />
        </span>
      </div>
      <div className="flex flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <DestinationIcon type={destinationType(trip)} size={36} />
          <span className="truncate text-[28px] leading-tight font-extrabold tracking-tight">
            {trip.destination || trip.name}
          </span>
        </div>
        <span className="truncate text-sm">
          {next
            ? `Tiếp theo ${next.start.slice(11, 16)} · ${next.title}`
            : trip.destination
              ? trip.name
              : TRAVEL_TYPE_LABEL[trip.travelType]}
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        <div className="h-2 flex-1 rounded-full bg-[var(--hero-track)]" aria-hidden>
          <div className="h-2 rounded-full bg-sun" style={{ width: `${pct}%` }} />
        </div>
        <span className="text-[13px] font-semibold">
          Việc {tasksDone}/{trip.tasks.length}
        </span>
      </div>
    </Link>
  );
}

function TripRow({ trip, now }: { trip: Trip; now: number }) {
  const left = daysUntil(trip, now);
  const ongoing = isOngoing(trip, now);
  const overdue = trip.tasks.filter(
    (t) => !t.done && t.dueAt && parseLocal(t.dueAt).getTime() < now,
  ).length;
  const type = destinationType(trip);

  return (
    <Link
      href={`/trips/${trip.id}`}
      className="glass-card flex items-center gap-3.5 rounded-[18px] p-3 active:scale-[0.99]"
    >
      <DestinationIcon type={type} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[17px] font-bold">{trip.destination || trip.name}</p>
        <p className="truncate text-[13px] text-muted">
          {DESTINATION_SHORT[type]} · {shortRange(trip.startDate, trip.endDate)} · {trip.members.length} người
        </p>
      </div>
      {overdue > 0 ? (
        <span className="shrink-0 rounded-full bg-danger-soft px-2.5 py-1 text-xs font-semibold text-danger">
          {overdue} quá hạn
        </span>
      ) : ongoing ? (
        <Pill>Đang đi</Pill>
      ) : left > 0 ? (
        <Pill>Còn {left} ngày</Pill>
      ) : null}
    </Link>
  );
}

function NavItem({ href, icon, label, active }: { href: string; icon: ReactNode; label: string; active?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex flex-col items-center gap-0.5 text-xs ${active ? "font-bold text-ocean" : "font-medium text-muted"}`}
    >
      <span className={`flex h-[30px] w-11 items-center justify-center rounded-full ${active ? "bg-brand/20" : ""}`}>
        {icon}
      </span>
      {label}
    </Link>
  );
}

/** Floating frosted tab bar; the trip shortcuts open the trip in focus. */
function BottomNav({ focus }: { focus?: Trip }) {
  const tripHref = (tab: string) => (focus ? `/trips/${focus.id}?tab=${tab}` : "/trips/new");
  return (
    <nav className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 mx-auto w-full max-w-md px-3.5">
      <div className="glass grid h-[68px] grid-cols-5 items-center rounded-[22px]">
        <NavItem href="/" icon={<HomeIcon />} label="Chuyến đi" active />
        <NavItem href={tripHref("plan")} icon={<CalendarIcon />} label="Lịch trình" />
        <Link
          href="/trips/new"
          aria-label="Tạo chuyến đi mới"
          className="btn-brand -mt-[26px] flex size-14 items-center justify-center justify-self-center rounded-full border-[3px] border-card"
        >
          <PlusIcon />
        </Link>
        <NavItem href={tripHref("money")} icon={<WalletIcon />} label="Chi phí" />
        <NavItem href={tripHref("tasks")} icon={<ChecklistIcon />} label="Việc" />
      </div>
    </nav>
  );
}

const supabase = createClient();

function SignOutButton({ className = "mt-10 w-full py-2" }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        // "local": sign out this device only; the default ("global") ends every device's session.
        await supabase.auth.signOut({ scope: "local" });
        resetStore();
        router.replace("/login");
        router.refresh();
      }}
      className={`text-sm text-muted underline ${className}`}
    >
      Đăng xuất
    </button>
  );
}

/* ---------- page ---------- */

export default function Home() {
  const trips = useTrips();
  const now = useNow();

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
            sidebarFooter={
              <div className="flex flex-col gap-1.5">
                <Link
                  href="/trips/new"
                  className="btn-brand flex h-11 items-center justify-center rounded-[14px] text-sm font-semibold"
                >
                  + Chuyến đi mới
                </Link>
                <PhoneLoginButton className="py-2" />
                <SignOutButton className="py-2" />
              </div>
            }
          >
            {(others.length > 0 || past.length > 0) && (
              <div className="grid grid-cols-2 gap-5">
                {others.length > 0 && (
                  <section className="flex flex-col gap-2.5">
                    <h2 className="text-[17px] font-bold">Sắp tới</h2>
                    {others.map((t) => (
                      <TripRow key={t.id} trip={t} now={now} />
                    ))}
                  </section>
                )}
                {past.length > 0 && (
                  <section className="flex flex-col gap-2.5">
                    <h2 className="text-[17px] font-bold">Đã đi</h2>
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
        <header className="mb-[18px] flex flex-col gap-0.5 pt-3">
          <span className="text-sm text-muted">{now ? greeting(now) : "Xin chào"}</span>
          <h1 className="text-[28px] leading-tight font-extrabold">Chuyến đi của mình</h1>
          <span className="text-sm text-muted">{subtitle}</span>
        </header>

        {trips === null ? (
          <p className="text-muted">Đang tải…</p>
        ) : trips.length === 0 ? (
          <div className="glass rounded-3xl p-8 text-center">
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
          <div className="flex flex-col gap-[18px]">
            {focus && (
              <>
                <div className="grid grid-cols-3 gap-2.5">
                  <StatTile icon={<ClockIcon />} value={focus.itinerary.length} label="Hoạt động" />
                  <StatTile icon={<UsersIcon />} value={focus.members.length} label="Thành viên" />
                  <StatTile
                    icon={<ChecklistIcon size={16} />}
                    value={focus.tasks.filter((t) => !t.done).length}
                    label="Việc còn lại"
                  />
                </div>
                <HeroCard trip={focus} now={now} />
              </>
            )}

            {others.length > 0 && (
              <section className="flex flex-col gap-2.5">
                <h2 className="text-[17px] font-bold">Sắp tới</h2>
                {others.map((t) => (
                  <TripRow key={t.id} trip={t} now={now} />
                ))}
              </section>
            )}

            {past.length > 0 && (
              <section className="flex flex-col gap-2.5">
                <h2 className="text-[17px] font-bold">Đã đi</h2>
                {past.map((t) => (
                  <TripRow key={t.id} trip={t} now={now} />
                ))}
              </section>
            )}
          </div>
        )}
        <div className="mt-10 flex flex-col">
          <PhoneLoginButton />
          <SignOutButton className="w-full py-2" />
        </div>
      </div>
      <div className={focus ? "lg:hidden" : undefined}>
        <BottomNav focus={focus} />
      </div>
    </main>
  );
}
