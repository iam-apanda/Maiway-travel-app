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
 * Full-screen picture of the destination type behind a trip page. Like the season picture on
 * Home, it stays still while the trip's glass sheet scrolls over it.
 */
export function DestinationBackground({ type }: { type: DestinationType }) {
  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-linear-to-b from-[#a9d4fb] to-[#fbe3ee]">
      {/* Phones: drawn taller and moved up, so the place shows between the title and the sheet. */}
      <div className="absolute inset-x-0 -top-[30%] bottom-0 lg:top-0">
        <Picture src={PICTURES[type]} className="object-[50%_25%] lg:object-[50%_58%]" />
      </div>
      <div className="absolute inset-x-0 top-0 h-[45%] bg-linear-to-b from-white/45 via-white/40 via-60% to-transparent" />
    </div>
  );
}

/** Picture of the destination type filling a card; the card clips it and is `relative`. */
export function DestinationPicture({ type }: { type: DestinationType }) {
  return <Picture src={PICTURES[type]} className="object-[50%_78%]" />;
}
