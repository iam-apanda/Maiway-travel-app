/** Pictures that follow the calendar: Home, login and forms (trip pages use the destination instead). */
export type CalendarScene =
  | "spring"
  | "summer"
  | "autumn"
  | "winter"
  | "christmas"
  | "new-year"
  | "tet"
  | "mid-autumn";

/**
 * Solar dates of Tết (1st of the 1st lunar month) and Trung thu (15th of the 8th), from the
 * Vietnamese lunar calendar at UTC+7. Do not take them from Intl's "chinese" calendar: it is
 * a day late for Tết 2027. Past the last year, only the seasons and solar holidays show.
 */
const LUNAR: Record<string, { tet: string; midAutumn: string }> = {
  2026: { tet: "2026-02-17", midAutumn: "2026-09-25" },
  2027: { tet: "2027-02-06", midAutumn: "2027-09-15" },
  2028: { tet: "2028-01-26", midAutumn: "2028-10-03" },
  2029: { tet: "2029-02-13", midAutumn: "2029-09-22" },
  2030: { tet: "2030-02-02", midAutumn: "2030-09-12" },
  2031: { tet: "2031-01-23", midAutumn: "2031-10-01" },
  2032: { tet: "2032-02-11", midAutumn: "2032-09-19" },
  2033: { tet: "2033-01-31", midAutumn: "2033-09-08" },
  2034: { tet: "2034-02-19", midAutumn: "2034-09-26" },
  2035: { tet: "2035-02-08", midAutumn: "2035-09-16" },
  2036: { tet: "2036-01-28", midAutumn: "2036-10-04" },
};

/** Whole days from `a` to `b`, both "YYYY-MM-DD". */
const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

/** The picture for a local date ("YYYY-MM-DD"): a holiday if there is one, else the season. */
export function sceneForDate(date: string): CalendarScene {
  const lunar = LUNAR[date.slice(0, 4)];
  if (lunar) {
    // A week of preparations through the 5th day of the new year.
    const tet = daysBetween(lunar.tet, date);
    if (tet >= -7 && tet <= 4) return "tet";
    if (Math.abs(daysBetween(lunar.midAutumn, date)) <= 2) return "mid-autumn";
  }
  const day = date.slice(5);
  if (day >= "12-18" && day <= "12-26") return "christmas";
  if (day >= "12-30" || day <= "01-02") return "new-year";
  const month = Number(date.slice(5, 7));
  if (month >= 2 && month <= 4) return "spring";
  if (month >= 5 && month <= 9) return "summer";
  if (month >= 10 && month <= 11) return "autumn";
  return "winter";
}
