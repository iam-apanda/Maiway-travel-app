/**
 * Maiway logo from the design: a cloud "M" drawn as one rounded stroke that
 * ends in a wind swirl, next to "Mai" in handwriting and "way" in the body font.
 */
const M_PATH =
  "M12 74 L12 44 C12 25 44 25 44 44 L44 52 C44 60 52 60 52 52 L52 44 C52 25 84 25 84 44 L84 60 C84 73 98 73 97 62 C96.5 56 90 56 89 60";

export function LogoMark({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      role="img"
      aria-label="Maiway"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
    >
      {/* Thicker stroke at small sizes so the mark stays legible, as in the design. */}
      <path
        d={M_PATH}
        fill="none"
        stroke="currentColor"
        strokeWidth={size <= 32 ? 13 : 10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Mark + wordmark. `size` is the wordmark's font size in px. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-3.5">
      {/* Pair with visible or sr-only text "Maiway"; the mark itself is then decorative. */}
      <span className="text-fg" aria-hidden>
        <LogoMark size={Math.round(size * 1.4)} />
      </span>
      <span aria-hidden className="tracking-tight whitespace-nowrap" style={{ fontSize: size }}>
        <span className="font-script text-[1.15em] text-fg">Mai</span>
        <span className="font-medium text-accent">way</span>
      </span>
    </span>
  );
}
