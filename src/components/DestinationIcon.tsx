import type { CSSProperties, ReactNode } from "react";
import { DESTINATION_LABEL, type DestinationType } from "@/lib/destination";

/**
 * Coloured glass tile for a destination type. Colour is only ever used inside
 * this icon (the rest of the UI stays aqua); the type is also written out in
 * text next to it, so the colour never carries meaning alone.
 */
const STYLE: Record<DestinationType, { from: string; to: string; shadow: string }> = {
  sea: { from: "83,191,203", to: "35,96,110", shadow: "rgba(30,78,91,0.18)" },
  mountain: { from: "166,196,58", to: "107,143,14", shadow: "rgba(107,143,14,0.18)" },
  city: { from: "138,124,242", to: "232,150,140", shadow: "rgba(170,120,200,0.2)" },
  heritage: { from: "246,185,126", to: "230,138,128", shadow: "rgba(230,138,128,0.18)" },
};

const GLYPH: Record<DestinationType, ReactNode> = {
  sea: (
    <>
      <circle cx="12" cy="8" r="3" />
      <path d="M2 15c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5" />
      <path d="M2 19c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5" />
    </>
  ),
  mountain: <path d="M3 19l6-10 4 6 2.5-3.5L21 19z" />,
  city: (
    <>
      <path d="M3 21h18" />
      <path d="M5 21V10h5v11" />
      <path d="M10 21V4h7v17" />
      <path d="M17 21v-7h3v7" />
      <path d="M13 8h1M13 12h1M13 16h1M7 14h1" />
    </>
  ),
  heritage: (
    <>
      <path d="M12 2v3" />
      <path d="M8 5h8" />
      <path d="M7.5 5C6 8 6 14 7.5 17h9c1.5-3 1.5-9 0-12" />
      <path d="M9 17v2h6v-2" />
      <path d="M12 19v3" />
      <path d="M7 11h10" />
    </>
  ),
};

export function DestinationIcon({ type, size = 52 }: { type: DestinationType; size?: number }) {
  const s = STYLE[type];
  const style: CSSProperties = {
    width: size,
    height: size,
    borderRadius: Math.round(size * 0.22), // about 22% of the side, per the icon rules
    background: `linear-gradient(150deg, rgba(${s.from},0.92), rgba(${s.to},0.92))`,
    border: "1px solid rgba(255,255,255,0.55)",
    boxShadow: `0 4px 12px ${s.shadow}, inset 0 1px 0 rgba(255,255,255,0.35)`,
  };
  return (
    <span style={style} className="flex shrink-0 items-center justify-center">
      <svg
        role="img"
        aria-label={DESTINATION_LABEL[type]}
        width={Math.round(size * 0.48)}
        height={Math.round(size * 0.48)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {GLYPH[type]}
      </svg>
    </span>
  );
}
