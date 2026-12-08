/**
 * Google Maps links (Maps URLs). They need no API key and open the Google Maps
 * app on phones when it is installed.
 * https://developers.google.com/maps/documentation/urls/get-started
 */
const BASE = "https://www.google.com/maps";
const enc = encodeURIComponent;

/** Show a place on the map. */
export function placeUrl(place: string): string {
  return `${BASE}/search/?api=1&query=${enc(place)}`;
}

/** Directions to `destination`; from the current location when no origin is given. */
export function directionsUrl(destination: string, origin?: string): string {
  const from = origin ? `&origin=${enc(origin)}` : "";
  return `${BASE}/dir/?api=1${from}&destination=${enc(destination)}`;
}

/** Most phones honour only a few waypoints, so long days are cut to 9 stops in between. */
const MAX_WAYPOINTS = 9;

/** One route through the places in order; null when fewer than two. */
export function routeUrl(places: string[]): string | null {
  const stops = places.filter(Boolean);
  if (stops.length < 2) return null;
  const origin = stops[0];
  const destination = stops[stops.length - 1];
  const waypoints = stops.slice(1, -1).slice(0, MAX_WAYPOINTS);
  const via = waypoints.length ? `&waypoints=${waypoints.map(enc).join("%7C")}` : "";
  return `${BASE}/dir/?api=1&origin=${enc(origin)}&destination=${enc(destination)}${via}`;
}
