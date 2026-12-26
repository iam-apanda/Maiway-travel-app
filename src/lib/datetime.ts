const pad = (n: number) => String(n).padStart(2, "0");

/** Parse "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" as a local time. */
export function parseLocal(value: string): Date {
  const [d, t = "00:00"] = value.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const [h, min] = t.split(":").map(Number);
  return new Date(y, m - 1, day, h, min);
}

export function toLocal(date: Date): string {
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function shiftHours(value: string, hours: number): string {
  const d = parseLocal(value);
  d.setMinutes(d.getMinutes() + Math.round(hours * 60));
  return toLocal(d);
}

const WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

/** "T6, 20/12" */
export function formatDate(value: string): string {
  const d = parseLocal(value);
  return `${WEEKDAY[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

const WEEKDAY_LONG = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

/** "Chủ Nhật 13/12" */
export function formatLongDate(value: string): string {
  const d = parseLocal(value);
  return `${WEEKDAY_LONG[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

/** "T6, 20/12 · 08:00" */
export function formatDateTime(value: string): string {
  const d = parseLocal(value);
  return `${formatDate(value)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatRange(start: string, end: string): string {
  const s = parseLocal(start);
  const e = parseLocal(end);
  const days = Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1;
  const startText = `${pad(s.getDate())}/${pad(s.getMonth() + 1)}`;
  const endText = `${pad(e.getDate())}/${pad(e.getMonth() + 1)}/${e.getFullYear()}`;
  return `${startText} – ${endText} · ${days} ngày`;
}

/** "12–14/12", or "30/12–02/01" across months. */
export function formatShortRange(start: string, end: string): string {
  const s = parseLocal(start);
  const e = parseLocal(end);
  const endText = `${pad(e.getDate())}/${pad(e.getMonth() + 1)}`;
  return s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()
    ? `${pad(s.getDate())}–${endText}`
    : `${pad(s.getDate())}/${pad(s.getMonth() + 1)}–${endText}`;
}

/** "còn 3 ngày", "còn 5 giờ", "quá hạn 2 giờ" */
export function formatRelative(value: string, now: number): string {
  const diff = parseLocal(value).getTime() - now;
  const abs = Math.abs(diff);
  const hours = Math.round(abs / 3_600_000);
  const days = Math.round(abs / 86_400_000);
  const text =
    abs < 3_600_000
      ? `${Math.max(1, Math.round(abs / 60_000))} phút`
      : hours < 48
        ? `${hours} giờ`
        : `${days} ngày`;
  return diff >= 0 ? `còn ${text}` : `quá hạn ${text}`;
}
