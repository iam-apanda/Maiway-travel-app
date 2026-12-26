"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { BellIcon, CloseIcon, SearchIcon } from "@/components/icons";
import { Tag } from "@/components/ui";
import { type TripAlert, sharingAlerts, tripAlerts } from "@/lib/alerts";
import { SEARCH_KIND_LABEL, type SearchResult, searchTrips } from "@/lib/search";
import { dismissNotice } from "@/lib/sharing";
import { useSharing } from "@/lib/store";
import type { Trip } from "@/lib/types";

/* Tools in the Home header. Both sit on the ocean gradient, so they use glass level 2. */

const TONE_LABEL: Record<TripAlert["tone"], string> = {
  coral: "Gấp",
  sun: "Sắp tới hạn",
  aqua: "Sắp diễn ra",
};

/**
 * Bell with a Sunshine count badge; opens a solid card of requests and news
 * from people sharing a trip, then reminders built
 * from the trips (overdue and due-soon tasks, trips and activities coming up,
 * over budget). Closes on Escape or a click outside.
 */
export function NotificationsButton({ trips, now }: { trips: Trip[]; now: number }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const sharing = useSharing();
  const alerts = [...sharingAlerts(sharing, trips), ...tripAlerts(trips, now)];
  const urgent = alerts.filter((a) => a.tone !== "aqua").length;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={alerts.length ? `Thông báo, ${alerts.length} mục` : "Thông báo"}
        className="glass-2 relative flex size-11 items-center justify-center rounded-full text-white"
      >
        <BellIcon />
        {alerts.length > 0 && (
          <span
            aria-hidden
            className={`absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-fg ${
              urgent ? "bg-sun" : "bg-white"
            }`}
          >
            {alerts.length > 9 ? "9+" : alerts.length}
          </span>
        )}
      </button>
      {open && (
        <div
          id={panelId}
          role="region"
          aria-label="Thông báo"
          className="card absolute top-full right-0 z-30 mt-2 flex max-h-[min(70vh,480px)] w-[min(340px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-[20px] text-fg [text-shadow:none]"
        >
          <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
            <b className="text-[15px]">Thông báo</b>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng thông báo"
              className="-mr-2 flex size-11 items-center justify-center text-muted"
            >
              <CloseIcon />
            </button>
          </div>
          {alerts.length === 0 ? (
            <p className="serif border-t border-line px-4 py-4 text-lg text-accent">
              Mọi thứ đã sẵn sàng. Cứ thong thả mà đi.
            </p>
          ) : (
            <ul className="overflow-y-auto">
              {alerts.map((a) => (
                <li key={a.id} className="border-t border-line">
                  <Link
                    href={a.href}
                    onClick={() => {
                      setOpen(false);
                      if (a.noticeId) void dismissNotice(a.noticeId);
                    }}
                    className="flex items-start gap-3 px-4 py-3 hover:bg-bg"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm font-semibold">{a.title}</span>
                      <span className="text-[13px] text-muted">{a.detail}</span>
                    </span>
                    <Tag tone={a.tone}>{a.label ?? TONE_LABEL[a.tone]}</Tag>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** Search field on the gradient (glass level 2, white text). */
export function SearchField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="glass-2 flex h-[50px] items-center gap-2.5 rounded-2xl px-3.5 text-white">
      <SearchIcon />
      <input
        type="search"
        aria-label="Tìm trong các chuyến đi"
        placeholder="Tìm chuyến đi, hoạt động, khoản chi"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onChange("")}
        className="min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-white/85 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Xoá tìm kiếm"
          className="-mr-2 flex size-11 items-center justify-center"
        >
          <CloseIcon />
        </button>
      )}
    </label>
  );
}

const KIND_TONE: Record<SearchResult["kind"], "aqua" | "sun" | "success" | "clay" | "neutral"> = {
  trip: "aqua",
  activity: "aqua",
  task: "sun",
  packing: "clay",
  expense: "success",
};

/** Search results: one solid card, rows linking to the right trip tab. */
export function SearchResults({ trips, query }: { trips: Trip[]; query: string }) {
  const results = searchTrips(trips, query);
  return (
    <section aria-live="polite" className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">
        {results.length ? `${results.length} kết quả` : "Không tìm thấy"}
      </h2>
      {results.length === 0 ? (
        <p className="serif text-lg text-accent">Chưa có gì khớp. Thử một từ khác nhé.</p>
      ) : (
        <ul className="card overflow-hidden rounded-[20px]">
          {results.map((r, i) => (
            <li key={`${r.kind}-${r.id}`} className={i ? "border-t border-line" : ""}>
              <Link href={r.href} className="flex items-center gap-3 px-4 py-3 hover:bg-bg">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-semibold">{r.title}</span>
                  <span className="truncate text-[13px] text-muted">{r.detail}</span>
                </span>
                <Tag tone={KIND_TONE[r.kind]}>{SEARCH_KIND_LABEL[r.kind]}</Tag>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
