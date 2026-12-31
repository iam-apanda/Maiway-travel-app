"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { HomeIcon, PlusIcon } from "@/components/icons";
import { AppIcon, Wordmark } from "@/components/Logo";
import { formatShortRange, toLocal } from "@/lib/datetime";
import { useTrips } from "@/lib/store";
import type { Trip } from "@/lib/types";
import { useNow } from "@/lib/useNow";

type Screen = "home" | "new" | "settings";

const linkClass = (active: boolean) =>
  `flex items-center gap-2.5 rounded-[14px] px-3 transition-colors ${
    active ? "bg-brand/20 font-bold text-accent" : "font-medium text-fg hover:bg-brand/10"
  }`;

function TripLinks({ title, trips, current }: { title: string; trips: Trip[]; current?: string }) {
  if (trips.length === 0) return null;
  return (
    <section className="flex flex-col gap-0.5">
      <h2 className="px-3 pt-3 pb-1 text-xs font-semibold tracking-normal text-muted">{title}</h2>
      {trips.map((t) => (
        <Link
          key={t.id}
          href={`/trips/${t.id}`}
          aria-current={t.id === current ? "page" : undefined}
          className={`${linkClass(t.id === current)} min-h-12 py-1.5`}
        >
          <span className="min-w-0">
            <span className="block truncate text-sm">{t.destination || t.name}</span>
            <span className={`block truncate text-xs font-normal ${t.id === current ? "text-fg" : "text-muted"}`}>
              {formatShortRange(t.startDate, t.endDate)}
            </span>
          </span>
        </Link>
      ))}
    </section>
  );
}

/** Desktop navigation: overview, every trip, new trip and settings. */
function Sidebar({ active, tripId }: { active?: Screen; tripId?: string }) {
  const trips = useTrips();
  const now = useNow();
  const today = now ? toLocal(new Date(now)).slice(0, 10) : "";
  const upcoming = (trips ?? [])
    .filter((t) => t.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = (trips ?? [])
    .filter((t) => t.endDate < today)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));

  return (
    <nav
      aria-label="Thanh bên"
      className="glass-nav sticky top-6 z-20 hidden h-[calc(100dvh-3rem)] w-[240px] shrink-0 flex-col rounded-3xl px-3 py-5 lg:flex"
    >
      <Link href="/" className="flex items-center gap-2.5 rounded-[14px] px-2.5 pb-4">
        <AppIcon size={36} />
        <Wordmark size={28} />
        <span className="sr-only">Maiway, về trang chính</span>
      </Link>
      <Link href="/" aria-current={active === "home" ? "page" : undefined} className={`${linkClass(active === "home")} min-h-11 text-sm`}>
        <HomeIcon size={20} />
        Tổng quan
      </Link>
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-3">
        <TripLinks title="Đang đi và sắp tới" trips={upcoming} current={tripId} />
        <TripLinks title="Đã đi" trips={past} current={tripId} />
      </div>
      <div className="flex flex-col gap-1 border-t border-line pt-3">
        <Link
          href="/trips/new"
          aria-current={active === "new" ? "page" : undefined}
          className="btn-brand flex h-12 items-center justify-center gap-2 rounded-[14px] text-[15px] font-semibold"
        >
          <PlusIcon size={18} />
          Chuyến đi mới
        </Link>
        <Link
          href="/settings"
          aria-current={active === "settings" ? "page" : undefined}
          className={`${linkClass(active === "settings")} min-h-11 justify-center text-sm`}
        >
          Cài đặt
        </Link>
      </div>
    </nav>
  );
}

/**
 * Frame of the main screens. Phones see only `children`, in the phone-width column.
 * From 1024px, data-wide lets the root layout use the full width and the sidebar appears.
 */
export function DesktopShell({
  active,
  tripId,
  children,
}: {
  active?: Screen;
  /** The trip on screen, highlighted in the sidebar */
  tripId?: string;
  children: ReactNode;
}) {
  return (
    <div data-wide="" className="lg:flex lg:items-start lg:gap-6">
      <Sidebar active={active} tripId={tripId} />
      <div className="min-w-0 lg:flex-1">{children}</div>
    </div>
  );
}
