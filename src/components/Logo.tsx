import { useId } from "react";

/**
 * Maiway logo from Design System v1.0: the "M" is one free brush stroke (up a
 * long slope, over a high peak, down a valley, a lower peak, then onward),
 * thick at both ends and thin in the valley. Wordmark: "maiway" in Montserrat
 * 800, lower case, ending in a square dot ("your destination").
 * Montserrat is used only here; the UI uses Plus Jakarta Sans.
 */
export const M_VIEWBOX = "0 0 110 50.1";
export const M_PATH =
  "M38.5 5.0C38.1 5.0 37.6 5.1 37.2 5.2C36.8 5.3 36.4 5.3 35.9 5.4C35.5 5.6 35.1 5.7 34.7 5.9C34.3 6.1 33.8 6.2 33.4 6.4C33.0 6.6 32.6 6.9 32.2 7.2C31.8 7.4 31.3 7.7 30.9 8.0C30.5 8.2 30.1 8.6 29.8 8.9C29.4 9.2 29.0 9.5 28.7 9.8C28.4 10.0 28.2 10.3 27.9 10.6C27.5 10.9 27.1 11.2 26.7 11.5C26.3 11.9 26.0 12.3 25.7 12.6C25.4 13.0 25.1 13.2 24.8 13.5C24.5 13.8 24.3 14.1 24.0 14.4C23.7 14.7 23.4 15.1 23.1 15.5C22.8 15.8 22.5 16.1 22.2 16.5C21.9 16.8 21.6 17.2 21.3 17.6C21.0 17.9 20.7 18.2 20.4 18.5C20.1 18.9 19.8 19.3 19.5 19.7C19.2 20.1 18.9 20.4 18.6 20.8C18.3 21.1 18.0 21.5 17.7 21.9C17.4 22.2 17.1 22.7 16.8 23.0C16.5 23.4 16.2 23.7 15.9 24.1C15.6 24.5 15.4 24.9 15.0 25.3C14.7 25.7 14.4 26.0 14.1 26.4C13.7 26.8 13.5 27.2 13.2 27.6C12.9 28.0 12.6 28.5 12.3 28.9C12.0 29.2 11.7 29.6 11.4 29.9C11.1 30.3 10.7 30.7 10.4 31.1C10.1 31.5 9.8 31.9 9.5 32.3C9.2 32.7 8.9 33.1 8.6 33.4C8.3 33.8 8.0 34.1 7.7 34.5C7.4 34.9 7.1 35.2 6.8 35.6C6.5 36.0 6.2 36.4 5.9 36.8C5.6 37.3 5.4 37.7 5.3 38.1C5.1 38.5 5.0 38.9 5.0 39.3C5.0 39.8 5.0 40.2 5.0 40.6C5.0 41.0 5.1 41.4 5.3 41.9C5.4 42.3 5.7 42.7 6.0 43.1C6.3 43.5 6.6 43.8 7.0 44.1C7.3 44.4 7.8 44.6 8.2 44.7C8.6 44.9 9.1 45.0 9.5 45.1C9.9 45.1 10.3 45.1 10.7 45.1C11.2 45.0 11.6 44.9 12.0 44.7C12.4 44.6 12.9 44.3 13.3 44.0C13.6 43.7 14.0 43.4 14.3 43.1C14.7 42.8 14.9 42.6 15.2 42.3C15.5 42.0 15.8 41.7 16.0 41.4C16.3 41.1 16.6 40.9 16.8 40.6C17.1 40.3 17.4 39.9 17.7 39.5C18.0 39.2 18.3 38.8 18.6 38.5C18.9 38.1 19.2 37.7 19.5 37.4C19.8 37.0 20.1 36.7 20.4 36.3C20.7 35.9 21.1 35.5 21.4 35.1C21.7 34.7 22.0 34.4 22.3 34.0C22.6 33.6 22.9 33.2 23.2 32.8C23.5 32.4 23.8 32.1 24.1 31.7C24.4 31.3 24.7 30.9 25.0 30.5C25.3 30.1 25.6 29.7 25.9 29.3C26.2 28.9 26.6 28.5 26.9 28.1C27.2 27.8 27.5 27.4 27.8 27.0C28.1 26.6 28.4 26.1 28.7 25.7C29.0 25.3 29.3 25.0 29.6 24.6C29.9 24.3 30.2 23.8 30.6 23.5C30.9 23.1 31.2 22.7 31.5 22.4C31.7 22.1 32.0 21.8 32.3 21.4C32.5 21.1 32.9 20.7 33.2 20.3C33.5 20.0 33.8 19.8 34.1 19.5C34.3 19.2 34.6 18.9 34.9 18.6C35.1 18.3 35.4 18.1 35.8 17.8C36.1 17.5 36.6 17.2 37.0 16.9C37.4 16.7 37.9 16.4 38.3 16.3C38.7 16.2 39.1 16.0 39.5 16.0C39.9 16.1 40.4 16.3 40.8 16.6C41.2 16.8 41.5 17.1 41.8 17.4C42.1 17.7 42.4 18.0 42.7 18.4C43.0 18.7 43.3 19.2 43.6 19.6C43.9 20.0 44.2 20.5 44.5 20.9C44.7 21.3 44.9 21.7 45.2 22.1C45.4 22.5 45.7 23.0 46.0 23.4C46.2 23.8 46.5 24.2 46.7 24.6C46.9 25.1 47.2 25.5 47.4 25.9C47.7 26.3 47.9 26.7 48.1 27.2C48.4 27.6 48.5 28.0 48.8 28.4C49.0 28.8 49.2 29.2 49.5 29.7C49.7 30.1 50.0 30.5 50.2 30.9C50.4 31.3 50.7 31.8 50.9 32.2C51.2 32.6 51.4 33.0 51.6 33.4C51.9 33.8 52.3 34.3 52.6 34.7C52.9 35.1 53.2 35.4 53.5 35.8C53.8 36.1 54.0 36.3 54.3 36.6C54.6 36.9 54.9 37.2 55.2 37.5C55.6 37.8 56.1 38.1 56.5 38.4C56.9 38.6 57.3 38.9 57.7 39.1C58.2 39.3 58.6 39.5 59.0 39.7C59.4 39.9 59.8 40.0 60.2 40.1C60.7 40.2 61.1 40.2 61.5 40.2C61.9 40.3 62.3 40.4 62.8 40.4C63.2 40.4 63.6 40.3 64.0 40.2C64.4 40.2 64.9 40.2 65.3 40.1C65.7 40.0 66.1 39.8 66.5 39.6C66.9 39.5 67.4 39.3 67.8 39.1C68.2 38.9 68.6 38.6 69.0 38.3C69.5 38.0 69.9 37.7 70.3 37.4C70.7 37.1 71.0 36.8 71.3 36.5C71.6 36.2 71.9 35.8 72.2 35.5C72.5 35.2 72.7 35.0 73.0 34.7C73.3 34.4 73.6 34.0 73.9 33.6C74.2 33.2 74.6 32.8 74.9 32.4C75.2 32.0 75.4 31.6 75.8 31.2C76.1 30.8 76.4 30.3 76.7 29.9C77.1 29.5 77.3 29.2 77.6 28.8C77.9 28.4 78.2 27.9 78.5 27.5C78.9 27.2 79.2 26.9 79.5 26.6C79.9 26.4 80.4 26.1 80.8 26.0C81.2 25.9 81.6 26.0 82.0 26.2C82.5 26.3 82.9 26.7 83.3 27.0C83.7 27.3 83.9 27.7 84.2 28.0C84.5 28.4 84.8 28.9 85.1 29.3C85.4 29.7 85.7 30.1 86.0 30.6C86.3 31.0 86.5 31.4 86.8 31.8C87.1 32.2 87.4 32.7 87.7 33.1C88.0 33.5 88.3 33.9 88.6 34.3C88.9 34.7 89.2 35.2 89.5 35.6C89.8 36.0 90.1 36.4 90.4 36.7C90.7 37.1 91.0 37.5 91.3 37.8C91.6 38.2 91.9 38.4 92.3 38.7C92.6 39.0 93.0 39.3 93.4 39.6C93.8 39.9 94.3 40.2 94.7 40.4C95.1 40.7 95.5 40.8 95.9 41.0C96.4 41.1 96.8 41.2 97.2 41.3C97.6 41.4 98.0 41.6 98.5 41.7C98.9 41.7 99.3 41.7 99.7 41.7C100.1 41.7 100.5 41.6 101.0 41.5C101.4 41.4 101.8 41.3 102.2 41.1C102.6 40.8 103.0 40.5 103.4 40.2C103.7 39.8 104.0 39.5 104.3 39.2C104.5 38.8 104.7 38.3 104.8 37.9C104.9 37.5 105.0 37.1 105.0 36.7C105.0 36.2 105.1 35.8 105.0 35.4C104.9 35.0 104.6 34.5 104.4 34.1C104.1 33.8 103.8 33.4 103.4 33.2C103.0 32.9 102.5 32.7 102.1 32.4C101.7 32.2 101.3 32.0 100.9 31.7C100.5 31.5 100.1 31.1 99.7 30.8C99.3 30.5 99.0 30.2 98.7 29.8C98.4 29.5 98.1 29.1 97.8 28.8C97.5 28.4 97.2 28.0 96.9 27.6C96.6 27.2 96.3 26.7 95.9 26.3C95.6 25.9 95.3 25.6 95.0 25.2C94.7 24.8 94.4 24.3 94.1 23.9C93.8 23.5 93.6 23.2 93.3 22.8C93.0 22.5 92.7 22.1 92.4 21.8C92.1 21.5 91.7 21.2 91.5 21.0C91.2 20.7 91.0 20.4 90.7 20.2C90.3 19.9 90.0 19.6 89.6 19.3C89.2 18.9 88.7 18.6 88.3 18.3C87.9 18.0 87.5 17.8 87.1 17.6C86.6 17.3 86.2 17.1 85.8 16.9C85.4 16.7 85.0 16.6 84.6 16.5C84.1 16.3 83.7 16.2 83.3 16.1C82.9 16.0 82.5 16.0 82.0 15.9C81.6 15.9 81.2 15.9 80.8 15.9C80.4 15.9 79.9 15.9 79.5 15.9C79.1 16.0 78.7 16.0 78.3 16.1C77.9 16.2 77.4 16.3 77.0 16.5C76.6 16.6 76.2 16.7 75.8 16.9C75.3 17.1 74.9 17.4 74.5 17.6C74.1 17.9 73.7 18.2 73.3 18.5C72.8 18.8 72.4 19.1 72.1 19.4C71.8 19.7 71.6 19.9 71.3 20.2C71.0 20.6 70.7 21.0 70.4 21.3C70.1 21.6 69.8 21.8 69.5 22.1C69.2 22.5 68.9 22.9 68.6 23.3C68.3 23.7 68.0 24.1 67.7 24.5C67.4 24.9 67.1 25.2 66.8 25.6C66.5 26.0 66.1 26.5 65.8 26.9C65.5 27.2 65.3 27.5 65.0 27.8C64.7 28.1 64.5 28.4 64.1 28.6C63.7 28.8 63.3 29.1 62.8 29.1C62.4 29.1 62.0 28.8 61.7 28.6C61.3 28.3 61.1 28.0 60.8 27.7C60.5 27.3 60.3 26.9 60.1 26.4C59.8 26.0 59.6 25.6 59.3 25.2C59.1 24.8 58.9 24.3 58.7 23.9C58.5 23.5 58.2 23.1 58.0 22.7C57.8 22.2 57.6 21.8 57.4 21.4C57.2 21.0 57.0 20.6 56.7 20.2C56.5 19.7 56.3 19.3 56.1 18.9C55.9 18.5 55.6 18.1 55.4 17.6C55.2 17.2 55.0 16.8 54.8 16.4C54.6 16.0 54.3 15.6 54.1 15.1C53.8 14.7 53.6 14.3 53.3 13.9C53.1 13.5 52.8 13.0 52.5 12.6C52.2 12.2 51.9 11.8 51.6 11.4C51.3 10.9 51.0 10.5 50.7 10.1C50.4 9.8 50.1 9.6 49.8 9.3C49.6 9.0 49.4 8.8 49.0 8.5C48.7 8.2 48.3 7.9 47.9 7.6C47.5 7.3 47.0 7.0 46.6 6.7C46.2 6.4 45.8 6.2 45.4 6.1C44.9 5.9 44.5 5.8 44.1 5.7C43.7 5.6 43.3 5.4 42.8 5.4C42.4 5.3 42.0 5.2 41.6 5.2C41.2 5.1 40.8 5.0 40.3 5.0C39.9 5.0 39.4 5.0 39.1 5.0C38.8 5.0 38.8 5.0 38.5 5.0Z";

type MarkTone = "gradient" | "light" | "ink" | "ocean" | "white";

/** Ocean gradient runs left (Deep Ocean) to right (Ocean Aqua), as in the guideline. */
const GRADIENT: Record<"gradient" | "light", [string, string]> = {
  gradient: ["#167D91", "#35C6C8"],
  light: ["#91D5F0", "#35C6C8"], // on dark grounds
};

const SOLID: Record<"ink" | "ocean" | "white", string> = {
  ink: "currentColor",
  ocean: "#167D91",
  white: "#FFFFFF",
};

/**
 * The brush "M". `size` is its width in px (it is 2.2 times wider than tall); min 24px.
 * `destination` adds variant B: a Sunshine square at the end of the stroke, the same
 * shape as the wordmark dot. For splash and onboarding only, never small icons.
 */
export function LogoMark({
  size = 44,
  tone = "gradient",
  destination = false,
  className = "",
}: {
  size?: number;
  tone?: MarkTone;
  destination?: boolean;
  className?: string;
}) {
  const id = useId();
  const gradient = tone === "gradient" || tone === "light" ? GRADIENT[tone] : null;
  return (
    <svg
      aria-hidden
      width={size}
      height={Math.round((size * 50.1) / 110)}
      viewBox={M_VIEWBOX}
      className={className}
    >
      {gradient && (
        <defs>
          <linearGradient id={id} x1="0" y1="0.6" x2="1" y2="0.4">
            <stop offset="0" stopColor={gradient[0]} />
            <stop offset="1" stopColor={gradient[1]} />
          </linearGradient>
        </defs>
      )}
      <path d={M_PATH} fill={gradient ? `url(#${id})` : SOLID[tone as keyof typeof SOLID]} />
      {destination && <rect x="101" y="38" width="8" height="8" fill="#FFB84D" />}
    </svg>
  );
}

/**
 * "maiway" + square dot. `size` is the font size in px. The dot is Ocean Aqua
 * by default; Sunshine over photos and gradients, white or Deep Ocean in monochrome.
 */
export function Wordmark({
  size = 32,
  color = "var(--fg)",
  dot = "#35C6C8",
}: {
  size?: number;
  color?: string;
  dot?: string;
}) {
  return (
    <span
      aria-hidden
      className="font-logo leading-none font-extrabold whitespace-nowrap"
      style={{ fontSize: size, letterSpacing: "-0.02em", color }}
    >
      maiway
      <span
        className="inline-block"
        style={{ width: "0.19em", height: "0.19em", marginLeft: "0.07em", background: dot }}
      />
    </span>
  );
}

/**
 * Mark + wordmark, measured from the logo sheet: the mark is 2.375 times the
 * wordmark size wide (190px at 80px) with a 0.225em gap (18px at 80px).
 * `size` is the wordmark font size in px. `onColor`: white mark and word with a
 * Sunshine dot, for gradients and photos. `destination`: variant B mark.
 */
export function Logo({
  size = 32,
  onColor = false,
  destination = false,
}: {
  size?: number;
  onColor?: boolean;
  destination?: boolean;
}) {
  return (
    // Pair with visible or sr-only text "Maiway"; the logo itself is decorative.
    <span className="inline-flex items-center gap-[0.225em]" style={{ fontSize: size }}>
      <LogoMark
        size={Math.round(size * 2.375)}
        tone={onColor ? "white" : "gradient"}
        destination={destination}
      />
      <Wordmark size={size} color={onColor ? "#FFFFFF" : undefined} dot={onColor ? "#FFB84D" : undefined} />
    </span>
  );
}

/** Square app-icon tile: white M on the Aqua → Deep Ocean gradient. */
export function AppIcon({ size = 36 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.23),
        background: "linear-gradient(150deg, #35C6C8 0%, #1FA3B0 55%, #167D91 100%)",
        boxShadow: "0 3px 9px rgba(22,90,100,0.16)",
      }}
    >
      <LogoMark size={Math.round(size * 0.76)} tone="white" />
    </span>
  );
}
