"use client";

import type { ReactNode } from "react";

export function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${
        selected
          ? "border-brand bg-brand/15 font-semibold text-accent"
          : "border-line bg-card text-muted"
      }`}
    >
      {children}
    </button>
  );
}

/** 44px round frosted button for icon-only actions (back, map…). */
export const circleButtonClass =
  "glass flex size-11 shrink-0 items-center justify-center rounded-full text-fg";

/** Small tag (radius 8), e.g. "Còn 42 ngày": Aqua tint with Deep Ocean text. */
export function Pill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`shrink-0 rounded-lg bg-brand/15 px-2.5 py-1 text-xs font-semibold text-accent ${className}`}
    >
      {children}
    </span>
  );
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
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors ${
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
