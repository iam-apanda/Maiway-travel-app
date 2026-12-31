"use client";

import type { ReactNode } from "react";

export function Chip({
  selected,
  onClick,
  disabled,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={`relative rounded-full border px-3.5 py-2 before:absolute before:-inset-1 before:content-[''] text-sm font-medium transition-colors disabled:opacity-40 ${
        selected
          ? "border-brand bg-brand/15 font-semibold text-accent"
          : "border-line bg-card text-muted"
      }`}
    >
      {children}
    </button>
  );
}

/** Marks where a trip's tab bar starts, for `scrollToTabs`. */
export const TABS_ANCHOR = "trip-tabs";

/**
 * Brings a trip tab into view. On phones the tabs start below the picture, so this scrolls them
 * to the top of the screen; on desktop the tab is always near the top of the page.
 */
export function scrollToTabs(behavior: ScrollBehavior = "smooth") {
  const desktop = window.matchMedia("(min-width: 1024px)").matches;
  const anchor = document.getElementById(TABS_ANCHOR);
  const top = desktop || !anchor ? 0 : anchor.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top, behavior });
}

/** 44px round solid white button for icon-only actions (back, map…), as in the brief. */
export const circleButtonClass =
  "flex size-11 shrink-0 items-center justify-center rounded-full bg-card text-fg shadow-[0_4px_16px_rgba(22,90,100,0.08)]";

/**
 * Desktop columns of a trip tab: the content on the left and, with `sideColumnClass`, forms or
 * totals on the right that stay in view. The parent stacks them itself (flex-col) on phones.
 */
export const twoColumnClass =
  "lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[repeat(8,auto)_1fr] lg:gap-x-6 lg:gap-y-0 lg:*:mb-5 lg:*:col-start-1";
export const sideColumnClass = "lg:col-start-2! lg:row-span-full lg:self-start lg:sticky lg:top-24";

/** Primary button: 48px tall, radius 14, 15px/600, Ocean Aqua with Deep Ink text. */
export const primaryButtonClass =
  "btn-brand inline-flex h-12 items-center justify-center gap-2 rounded-[14px] px-5 text-[15px] font-semibold disabled:opacity-60";

const TAG_TONE = {
  aqua: "bg-brand/15 text-accent", // upcoming, sea, fixed
  sun: "bg-sun-soft text-warn", // ongoing, heritage
  success: "bg-success-soft text-success", // done, on plan
  coral: "bg-coral-soft text-coral-text", // over budget, overdue
  clay: "bg-clay-soft text-clay-text", // mountain
  neutral: "bg-line text-muted",
} as const;
export type TagTone = keyof typeof TAG_TONE;

/** Status tag, radius 8, from the component sheet's tag set. */
export function Tag({
  tone = "aqua",
  children,
  className = "",
}: {
  tone?: TagTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${TAG_TONE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/** Tag in the accent of the trip's picture, e.g. "Đang đi · Ngày 2/3". */
export function PlaceTag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-lg bg-place px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-fg">{children}</span>
  );
}

/** Aqua tag, e.g. "Còn 42 ngày". */
export function Pill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <Tag className={className}>{children}</Tag>;
}

/** Soft Mint tile holding an icon or an initial, icon in Deep Ocean. */
export function IconBadge({ children, size = 36 }: { children: ReactNode; size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-xl bg-accent-soft text-[13px] font-bold text-ocean"
    >
      {children}
    </span>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border-[1.5px] border-line bg-card px-3.5 py-3 text-fg outline-none placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/25";

export function Progress({ done, total }: { done: number; total: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line" aria-hidden>
      <div className="h-full bar-brand rounded-full transition-all" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Check({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      disabled={disabled}
      className={`relative mt-0.5 flex size-6 shrink-0 before:absolute before:-inset-3 before:content-[''] items-center justify-center rounded-lg border-2 transition-colors ${
        checked ? "border-brand bg-brand text-on-brand" : "border-line bg-card"
      }`}
    >
      {checked && (
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M3 8.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}
