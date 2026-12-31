import type { Trip } from "./types";

/** Kinds of place a trip goes to; each has its own icon colour (see DestinationIcon). */
export type DestinationType = "sea" | "mountain" | "city" | "heritage";

export const DESTINATION_LABEL: Record<DestinationType, string> = {
  sea: "Biển",
  mountain: "Núi, cao nguyên",
  city: "Thành phố",
  heritage: "Di sản, phố cổ",
};

/** Short label for a trip's sub-line, e.g. "Biển · 20–24/01". */
export const DESTINATION_SHORT: Record<DestinationType, string> = {
  sea: "Biển",
  mountain: "Núi",
  city: "Thành phố",
  heritage: "Di sản",
};

/** Small accent taken from each picture (tabs, tags, chosen day); Deep Ink text on it passes 4.5:1. */
export const DESTINATION_ACCENT: Record<DestinationType, string> = {
  sea: "#ffa79b", // hibiscus
  mountain: "#cfe063", // rice terraces
  city: "#c3befa", // evening sky
  heritage: "#ffb84d", // lanterns (Sunshine)
};

/** One line of story under a trip's name, in Fraunces italic. */
export const DESTINATION_STORY: Record<DestinationType, string> = {
  sea: "Mình để sóng dẫn đường nhé.",
  mountain: "Qua khúc cua kia là biển mây.",
  city: "Đi lạc một chút cũng hay mà.",
  heritage: "Rẽ vào ngõ nhỏ này xem có gì nhé?",
};

// Well-known places, matched against the destination text (accents ignored).
const KNOWN: [DestinationType, string[]][] = [
  ["heritage", ["hoi an", "hue", "ninh binh", "trang an", "tam coc", "kyoto", "pho co", "my son", "luang prabang", "angkor", "siem reap"]],
  ["mountain", ["da lat", "sa pa", "sapa", "ha giang", "moc chau", "mu cang chai", "tam dao", "bach ma", "cao bang", "ta xua", "y ty", "son la", "dien bien", "mang den", "fansipan"]],
  ["sea", ["da nang", "nha trang", "phu quoc", "quy nhon", "vung tau", "con dao", "phan thiet", "mui ne", "ha long", "cat ba", "co to", "phu yen", "bali", "phuket", "boracay", "bien", "dao", "beach"]],
];

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");

/**
 * Picks the destination type from the trip's tags first (beach, mountain),
 * then from well-known place names; anything else counts as a city.
 */
export function destinationType(trip: Pick<Trip, "destination" | "name" | "tags">): DestinationType {
  if (trip.tags.includes("beach") || trip.tags.includes("island")) return "sea";
  if (trip.tags.includes("mountain")) return "mountain";
  if (trip.tags.includes("city")) return "city";
  const text = fold(`${trip.destination} ${trip.name}`);
  for (const [type, places] of KNOWN) {
    if (places.some((p) => new RegExp(`\\b${p}\\b`).test(text))) return type;
  }
  return "city";
}
