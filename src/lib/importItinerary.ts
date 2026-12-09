/**
 * Reads itinerary rows from a CSV or Excel sheet and checks them against a trip.
 * Pure functions (no React, no network) so the rules can be tested on their own.
 * Only type imports here, so the file also runs under plain Node for tests.
 */
import type { ItineraryItem, Trip } from "./types";

export type Cell = string | number | boolean | Date | null | undefined;
export type ItineraryInput = Omit<ItineraryItem, "id">;

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_ROWS = 500;

export interface ImportRow {
  /** Line number in the file (1-based), shown to the user */
  line: number;
  item?: ItineraryInput;
  errors: string[];
  warnings: string[];
  /** Same title at the same start time already in the trip or earlier in the file */
  duplicate: boolean;
}

export type ImportResult = { ok: true; rows: ImportRow[] } | { ok: false; error: string };

/* ---------- CSV ---------- */

/** Decodes CSV bytes: UTF-8 (with or without BOM), else Windows-1258 as saved by Vietnamese Excel. */
export function decodeCsv(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("windows-1258").decode(bytes);
  }
}

/** RFC 4180 CSV: quoted fields, "" escapes, line breaks inside quotes. Separator , ; or tab, from the first line. */
export function parseCsv(text: string): string[][] {
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const count = (ch: string) => firstLine.replace(/"[^"]*"/g, "").split(ch).length - 1;
  const sep = [",", ";", "\t"].reduce((best, ch) => (count(ch) > count(best) ? ch : best), ",");

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === sep) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/* ---------- columns ---------- */

type Column = "date" | "start" | "end" | "title" | "place" | "fixed" | "note";

/** Lower case, no Vietnamese marks, letters and digits only: "Giờ bắt đầu" → "giobatdau". */
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const ALIASES: Record<Column, string[]> = {
  date: ["ngay", "date", "day", "ngaydi", "thoigian"],
  start: ["batdau", "giobatdau", "tu", "tugio", "start", "starttime", "from", "gio", "giodi", "time"],
  end: ["ketthuc", "gioketthuc", "den", "dengio", "end", "endtime", "to", "giove"],
  title: ["hoatdong", "tieude", "ten", "tenhoatdong", "title", "activity", "sukien", "viec", "noidung", "lichtrinh"],
  place: ["diadiem", "noi", "place", "location", "address", "diachi", "dia"],
  fixed: ["codinh", "fixed", "datcho", "booked", "dadat"],
  note: ["ghichu", "note", "notes", "mota", "description"],
};

function mapHeader(row: Cell[]): Partial<Record<Column, number>> {
  const map: Partial<Record<Column, number>> = {};
  row.forEach((cell, i) => {
    const key = fold(String(cell ?? ""));
    if (!key) return;
    const col = (Object.keys(ALIASES) as Column[]).find((c) => ALIASES[c].includes(key));
    if (col && map[col] === undefined) map[col] = i;
  });
  return map;
}

export const TEMPLATE_HEADER = ["Ngày", "Bắt đầu", "Kết thúc", "Hoạt động", "Địa điểm", "Cố định", "Ghi chú"];

/** Sample file using the trip's own dates, with a UTF-8 BOM so Excel shows Vietnamese correctly. */
export function templateCsv(trip: Pick<Trip, "startDate" | "endDate">): string {
  const [y, m, d] = trip.startDate.split("-");
  const day1 = `${d}/${m}/${y}`;
  const lines = [
    TEMPLATE_HEADER,
    [day1, "08:00", "10:00", "Ăn sáng và cà phê", "Chợ Đà Lạt", "", ""],
    [day1, "14:00", "16:30", "Tour tham quan", "Đồi chè Cầu Đất", "x", "Đã đặt, mang theo vé"],
    ["Ngày 2", "19:00", "21:00", "Ăn tối", "", "", "Ngày có thể ghi 'Ngày 2' thay cho ngày tháng"],
  ];
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return "﻿" + lines.map((l) => l.map(esc).join(",")).join("\r\n") + "\r\n";
}

/* ---------- values ---------- */

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

function validDate(y: number, m: number, d: number): string | undefined {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? ymd(y, m, d) : undefined;
}

/** Excel serial day (1 = 1900-01-01, with Excel's 1900 leap-year bug) → "YYYY-MM-DD". */
function fromSerial(serial: number): string {
  const dt = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86_400_000);
  return ymd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Excel stores times as a fraction of a day. */
function fromFraction(f: number): string {
  const minutes = Math.round((f - Math.floor(f)) * 24 * 60) % (24 * 60);
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** Returns the date of a cell, and a time when the cell also holds one ("05/12/2026 09:00"). */
function parseDate(cell: Cell, days: string[]): { date?: string; time?: string; error?: string } {
  if (cell instanceof Date) {
    if (cell.getUTCFullYear() < 1901) return { error: "ô ngày chỉ có giờ" };
    const date = ymd(cell.getUTCFullYear(), cell.getUTCMonth() + 1, cell.getUTCDate());
    const hasTime = cell.getUTCHours() || cell.getUTCMinutes();
    return { date, time: hasTime ? `${pad(cell.getUTCHours())}:${pad(cell.getUTCMinutes())}` : undefined };
  }
  if (typeof cell === "number") {
    if (cell >= 1 && cell <= days.length && Number.isInteger(cell)) return { date: days[cell - 1] };
    if (cell > 20_000 && cell < 80_000)
      return { date: fromSerial(cell), time: cell % 1 ? fromFraction(cell) : undefined };
    return { error: `"${cell}" không phải ngày` };
  }
  const s = String(cell ?? "").trim();
  if (!s) return { error: "thiếu ngày" };

  // "Ngày 2", "N2", "Day 2", "2"
  const dayNo = fold(s).match(/^(?:ngay|n|day|d)?(\d{1,2})$/);
  if (dayNo && !s.includes("/") && !s.includes("-")) {
    const n = Number(dayNo[1]);
    return n >= 1 && n <= days.length
      ? { date: days[n - 1] }
      : { error: `chuyến đi chỉ có ${days.length} ngày, không có ngày ${n}` };
  }

  const timePart = s.match(/\s(\d{1,2}[:h]\d{0,2})\s*$/i)?.[1];
  const datePart = timePart ? s.slice(0, s.lastIndexOf(timePart)).trim() : s;
  const time = timePart ? parseTime(timePart).time : undefined;

  // ISO "2026-12-05"
  let m = datePart.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const date = validDate(+m[1], +m[2], +m[3]);
    return date ? { date, time } : { error: `"${s}" không phải ngày hợp lệ` };
  }
  // Vietnamese order: day/month[/year], optionally "T2, 05/12"
  m = datePart.replace(/^[^\d]*,\s*/, "").match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?$/);
  if (m) {
    const [d, mo] = [+m[1], +m[2]];
    let years: number[];
    if (m[3]) years = [m[3].length === 2 ? 2000 + +m[3] : +m[3]];
    else {
      // No year: use the trip's year(s), so "02/01" on a New Year trip lands in the right year.
      const first = +days[0].slice(0, 4);
      years = [first, first + 1];
    }
    const candidates = years.map((y) => validDate(y, mo, d)).filter((x): x is string => !!x);
    const date = candidates.find((c) => days.includes(c)) ?? candidates[0];
    return date ? { date, time } : { error: `"${s}" không phải ngày hợp lệ (đọc theo ngày/tháng/năm)` };
  }
  return { error: `"${s}" không phải ngày (ví dụ 05/12/2026 hoặc Ngày 2)` };
}

/** "9:00", "09h30", "9h", "9:00 PM", Excel time fraction or Date. */
function parseTime(cell: Cell): { time?: string; error?: string } {
  if (cell instanceof Date) return { time: `${pad(cell.getUTCHours())}:${pad(cell.getUTCMinutes())}` };
  if (typeof cell === "number") {
    if (cell >= 0 && cell < 1) return { time: fromFraction(cell) };
    if (Number.isInteger(cell) && cell >= 0 && cell <= 23) return { time: `${pad(cell)}:00` };
    if (cell > 20_000) return { time: fromFraction(cell) };
    return { error: `"${cell}" không phải giờ` };
  }
  const s = String(cell ?? "").trim().toLowerCase();
  if (!s) return {};
  const m = s.match(/^(\d{1,2})\s*(?:[:h.g]\s*(\d{2})?)?\s*(?:p|ph|phut)?\s*(am|pm|sa|sáng|ch|chiều|tối)?$/);
  if (!m) return { error: `"${String(cell).trim()}" không phải giờ (ví dụ 09:00)` };
  let h = +m[1];
  const min = m[2] ? +m[2] : 0;
  const ampm = m[3];
  if (ampm && ["pm", "ch", "chiều", "tối"].includes(ampm) && h < 12) h += 12;
  if (ampm && ["am", "sa", "sáng"].includes(ampm) && h === 12) h = 0;
  if (h > 23 || min > 59) return { error: `"${String(cell).trim()}" không phải giờ hợp lệ` };
  return { time: `${pad(h)}:${pad(min)}` };
}

const YES = new Set(["x", "co", "yes", "y", "1", "true", "codinh", "dadat", "v", "ok"]);
const isYes = (cell: Cell) => cell === true || cell === 1 || YES.has(fold(String(cell ?? "")));

const text = (cell: Cell) => (cell instanceof Date ? "" : String(cell ?? "").trim());

/** Every date from start to end, "YYYY-MM-DD". */
function daysOf(trip: Pick<Trip, "startDate" | "endDate">): string[] {
  const out: string[] = [];
  const end = Date.parse(`${trip.endDate}T00:00:00Z`);
  for (let t = Date.parse(`${trip.startDate}T00:00:00Z`); t <= end && out.length < 400; t += 86_400_000) {
    const d = new Date(t);
    out.push(ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()));
  }
  return out;
}

const addHour = (time: string) => {
  const h = +time.slice(0, 2) + 1;
  return h > 23 ? "23:59" : `${pad(h)}:${time.slice(3)}`;
};

/* ---------- rows ---------- */

/** Turns sheet rows (header first, anywhere in the first 10 rows) into checked itinerary items. */
export function readRows(sheet: Cell[][], trip: Pick<Trip, "startDate" | "endDate" | "itinerary">): ImportResult {
  const headerAt = sheet.slice(0, 10).findIndex((r) => {
    const map = mapHeader(r);
    return map.title !== undefined && (map.date !== undefined || map.start !== undefined);
  });
  if (headerAt < 0)
    return {
      ok: false,
      error: `Không tìm thấy dòng tiêu đề. File cần có các cột: ${TEMPLATE_HEADER.slice(0, 4).join(", ")} (tải file mẫu để xem).`,
    };
  const col = mapHeader(sheet[headerAt]);
  if (col.date === undefined) return { ok: false, error: "Thiếu cột Ngày." };
  if (col.start === undefined) return { ok: false, error: "Thiếu cột Bắt đầu (giờ bắt đầu)." };

  const body = sheet
    .map((cells, i) => ({ cells, line: i + 1 }))
    .slice(headerAt + 1)
    .filter(({ cells }) => cells.some((c) => text(c) !== "" || c instanceof Date || typeof c === "number"));
  if (body.length === 0) return { ok: false, error: "File không có dòng dữ liệu nào dưới dòng tiêu đề." };
  if (body.length > MAX_ROWS) return { ok: false, error: `File có ${body.length} dòng, tối đa ${MAX_ROWS} dòng mỗi lần.` };

  const days = daysOf(trip);
  const key = (title: string, startAt: string) => `${startAt}|${fold(title)}`;
  const seen = new Set(trip.itinerary.map((i) => key(i.title, i.startAt)));
  const get = (cells: Cell[], c: Column) => (col[c] === undefined ? undefined : cells[col[c]!]);

  const rows = body.map(({ cells, line }): ImportRow => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const title = text(get(cells, "title"));
    if (!title) errors.push("thiếu tên hoạt động");

    const d = parseDate(get(cells, "date") ?? null, days);
    if (d.error) errors.push(d.error);
    else if (d.date && !days.includes(d.date))
      errors.push(`ngày ${d.date.split("-").reverse().join("/")} nằm ngoài chuyến đi`);

    // "09:00 - 11:00" in the start column counts as start and end.
    let startCell = get(cells, "start");
    let endCell = get(cells, "end");
    const range = typeof startCell === "string" ? startCell.split(/\s*[-–—]\s*|\s+đến\s+/) : null;
    if (range?.length === 2 && !text(endCell)) [startCell, endCell] = range;

    const s = parseTime(startCell);
    const start = s.time ?? d.time;
    if (s.error) errors.push(s.error);
    else if (!start) errors.push("thiếu giờ bắt đầu");

    const e = parseTime(endCell);
    let end = e.time;
    if (e.error) errors.push(e.error);
    else if (!end && start) {
      end = addHour(start);
      warnings.push("chưa có giờ kết thúc, tạm đặt 1 tiếng");
    }
    if (start && end && end <= start) errors.push(`giờ kết thúc (${end}) phải sau giờ bắt đầu (${start})`);

    if (errors.length || !d.date || !start || !end) return { line, errors, warnings: [], duplicate: false };

    const item: ItineraryInput = {
      title: title.slice(0, 200),
      place: text(get(cells, "place")).slice(0, 300),
      startAt: `${d.date}T${start}`,
      endAt: `${d.date}T${end}`,
      isFixed: isYes(get(cells, "fixed")),
      note: text(get(cells, "note")).slice(0, 1000) || undefined,
    };
    const k = key(item.title, item.startAt);
    const duplicate = seen.has(k);
    seen.add(k);
    return { line, item, errors, warnings, duplicate };
  });
  return { ok: true, rows };
}
