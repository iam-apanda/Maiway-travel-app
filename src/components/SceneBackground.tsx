"use client";

import Image, { type StaticImageData } from "next/image";
import autumn from "@/assets/backgrounds/autumn.webp";
import christmas from "@/assets/backgrounds/christmas.webp";
import city from "@/assets/backgrounds/city.webp";
import heritage from "@/assets/backgrounds/heritage.webp";
import midAutumn from "@/assets/backgrounds/mid-autumn.webp";
import mountain from "@/assets/backgrounds/mountain.webp";
import newYear from "@/assets/backgrounds/new-year.webp";
import sea from "@/assets/backgrounds/sea.webp";
import spring from "@/assets/backgrounds/spring.webp";
import summer from "@/assets/backgrounds/summer.webp";
import tet from "@/assets/backgrounds/tet.webp";
import winter from "@/assets/backgrounds/winter.webp";
import { toLocal } from "@/lib/datetime";
import type { DestinationType } from "@/lib/destination";
import { type CalendarScene, sceneForDate } from "@/lib/scenes";
import { useNow } from "@/lib/useNow";

/* Every picture keeps its top half as empty sky, where Deep Ink text passes 4.5:1. */
const PICTURES: Record<CalendarScene | DestinationType, StaticImageData> = {
  spring,
  summer,
  autumn,
  winter,
  christmas,
  "new-year": newYear,
  tet,
  "mid-autumn": midAutumn,
  sea,
  mountain,
  city,
  heritage,
};

function Picture({ src, className }: { src: StaticImageData; className: string }) {
  return (
    // unoptimized: already compressed, and /_next/static files are the ones sw.js keeps for offline use.
    <Image
      key={src.src}
      src={src}
      alt=""
      fill
      unoptimized
      loading="eager"
      fetchPriority="high"
      placeholder="blur"
      className={`object-cover ${className}`}
    />
  );
}

/**
 * Full-screen picture of the season or holiday. It stays still while glass panels scroll
 * over it. `soft` blurs and lightens it, for screens where people fill in forms.
 */
export function SeasonBackground({ soft = false }: { soft?: boolean }) {
  // 0 on the server: the prerendered page can't know the date, so it shows plain sky first.
  const now = useNow();
  const scene = now ? sceneForDate(toLocal(new Date(now)).slice(0, 10)) : null;
  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-linear-to-b from-[#a9d4fb] to-[#fbe3ee]">
      {scene && <Picture src={PICTURES[scene]} className={soft ? "scale-110 object-bottom blur-2xl" : "object-bottom sm:object-[50%_25%]"} />}
      {soft ? (
        <div className="absolute inset-0 bg-bg/70" />
      ) : (
        <div className="absolute inset-x-0 top-0 h-[45%] bg-linear-to-b from-white/35 to-transparent" />
      )}
    </div>
  );
}

/**
 * Picture of the destination type at the top of a trip page; fades into the page and scrolls
 * away with it. On desktop it is a rounded banner as wide as the trip, behind its header.
 */
export function DestinationHeader({ type }: { type: DestinationType }) {
  return (
    <div
      aria-hidden
      className="absolute top-0 left-1/2 -z-10 h-[340px] w-full max-w-md -translate-x-1/2 overflow-hidden mask-b-from-65% lg:h-[240px] lg:max-w-none lg:rounded-3xl lg:mask-none"
    >
      <Picture src={PICTURES[type]} className="object-[50%_45%] lg:object-[50%_58%]" />
      <div className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-white/45 to-transparent" />
    </div>
  );
}
