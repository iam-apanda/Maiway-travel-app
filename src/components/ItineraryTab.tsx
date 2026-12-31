"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { PlaneIcon, PlusIcon } from "@/components/icons";
import { ItineraryImport } from "@/components/ItineraryImport";
import { Chip, Field, Tag, inputClass, sideColumnClass, twoColumnClass } from "@/components/ui";
import { formatDate, shiftHours, toLocal } from "@/lib/datetime";
import {
  DAY_END,
  DAY_START,
  dayEntries,
  findGaps,
  formatDuration,
  tripDays,
  type Gap,
  type TimelineEntry,
} from "@/lib/itinerary";
import { directionsUrl, placeUrl, routeUrl } from "@/lib/maps";
import {
  addItineraryItem,
  removeItineraryItem,
  updateItineraryItem,
  type ItineraryInput,
} from "@/lib/store";
import type { ItineraryItem, Trip } from "@/lib/types";
import { useNow } from "@/lib/useNow";

const time = (dt: string) => dt.slice(11, 16);

/* ---------- form ---------- */

interface Draft {
  editingId?: string;
  day: string;
  start: string; // HH:mm
  end: string; // HH:mm
  title: string;
  place: string;
  isFixed: boolean;
  note: string;
}

function draftFor(day: string, startAt: string, endAt: string): Draft {
  return {
    day,
    start: time(startAt),
    end: time(endAt),
    title: "",
    place: "",
    isFixed: false,
    note: "",
  };
}

function draftFromItem(item: ItineraryItem): Draft {
  return {
    editingId: item.id,
    day: item.startAt.slice(0, 10),
    start: time(item.startAt),
    end: time(item.endAt),
    title: item.title,
    place: item.place,
    isFixed: item.isFixed,
    note: item.note ?? "",
  };
}

function ItineraryForm({
  trip,
  initial,
  onDone,
}: {
  trip: Trip;
  initial: Draft;
  onDone: () => void;
}) {
  const [d, setD] = useState(initial);
  const [error, setError] = useState("");
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setD({ ...d, [key]: value });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!d.title.trim()) return setError("Nhập tên hoạt động.");
    if (!d.start || !d.end) return setError("Chọn giờ bắt đầu và kết thúc.");
    if (d.end <= d.start) return setError("Giờ kết thúc phải sau giờ bắt đầu.");
    const input: ItineraryInput = {
      title: d.title.trim(),
      place: d.place.trim(),
      startAt: `${d.day}T${d.start}`,
      endAt: `${d.day}T${d.end}`,
      isFixed: d.isFixed,
      note: d.note.trim() || undefined,
    };
    if (d.editingId) updateItineraryItem(trip.id, d.editingId, input);
    else addItineraryItem(trip.id, input);
    onDone();
  };

  return (
    <form onSubmit={save} className="card space-y-3 rounded-[20px] p-4 ring-1 ring-brand-strong">
      <h3 className="font-semibold">{d.editingId ? "Sửa hoạt động" : "Thêm hoạt động"}</h3>
      <Field label="Hoạt động">
        <input
          className={inputClass}
          value={d.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder="Ăn trưa, tham quan, check-in khách sạn…"
          autoFocus
        />
      </Field>
      <Field label="Địa điểm (để mở Google Maps)">
        <input
          className={inputClass}
          value={d.place}
          onChange={(e) => set("place", e.target.value)}
          placeholder="Bà Nà Hills, Đà Nẵng"
        />
      </Field>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Ngày">
          <select className={inputClass} value={d.day} onChange={(e) => set("day", e.target.value)}>
            {tripDays(trip.startDate, trip.endDate).map((day) => (
              <option key={day} value={day}>
                {formatDate(day)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Từ">
          <input type="time" className={inputClass} value={d.start} onChange={(e) => set("start", e.target.value)} />
        </Field>
        <Field label="Đến">
          <input type="time" className={inputClass} value={d.end} onChange={(e) => set("end", e.target.value)} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <Chip selected={d.isFixed} onClick={() => set("isFixed", true)}>
          Cố định (đã đặt)
        </Chip>
        <Chip selected={!d.isFixed} onClick={() => set("isFixed", false)}>
          Linh hoạt
        </Chip>
      </div>
      <Field label="Ghi chú">
        <input
          className={inputClass}
          value={d.note}
          onChange={(e) => set("note", e.target.value)}
          placeholder="Mã đặt chỗ, giá vé, số điện thoại…"
        />
      </Field>
      {error && <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-brand flex h-12 flex-1 items-center justify-center rounded-[14px] text-[15px] font-semibold">
          Lưu
        </button>
        <button type="button" onClick={onDone} className="h-12 rounded-[14px] border-[1.5px] border-brand-strong px-4 text-[15px] font-semibold text-brand-strong">
          Huỷ
        </button>
      </div>
    </form>
  );
}

/* ---------- timeline ---------- */

/** Start time and the dashed line to the next row. */
function Rail({ at, quiet }: { at: string; quiet?: boolean }) {
  return (
    <div className="flex w-11 shrink-0 flex-col items-center pt-3">
      <span className={`text-[13px] leading-5 tabular-nums ${quiet ? "text-muted" : "font-bold"}`}>{time(at)}</span>
      <span className="journey-line mt-1.5 min-h-3 w-0.5 flex-1 opacity-50 [--brand-light:var(--muted)]" aria-hidden />
    </div>
  );
}

/** One stop. Closed, it is a plain row on the glass sheet; open, a white card with its note and actions. */
function EntryRow({
  trip,
  entry,
  previousPlace,
  open,
  onToggle,
  onEdit,
}: {
  trip: Trip;
  entry: TimelineEntry;
  previousPlace?: string;
  open: boolean;
  onToggle: () => void;
  /** Unset when the user may only view */
  onEdit?: (item: ItineraryItem) => void;
}) {
  const action = "inline-flex min-h-11 items-center";
  return (
    <li className="flex gap-2">
      <Rail at={entry.start} />
      <div className={`min-w-0 flex-1 rounded-[20px] ${open ? "card" : ""}`}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-h-11 w-full items-start gap-2 rounded-[20px] px-3 py-2.5 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="flex items-start gap-1.5 font-semibold">
              {entry.source === "transport" && (
                <span className="mt-0.5 shrink-0">
                  <PlaneIcon size={18} />
                </span>
              )}
              <span className="min-w-0 break-words">{entry.title}</span>
            </span>
            <span className="block text-xs text-muted">
              {time(entry.start)}–{time(entry.end)}
              {entry.source === "transport" && " · giờ khởi hành"}
              {!open && entry.place && ` · ${entry.place}`}
            </span>
          </span>
          {entry.isFixed ? <Tag tone={open ? "aqua" : "white"}>Cố định</Tag> : open && <Tag tone="neutral">Linh hoạt</Tag>}
        </button>
        {open && (
          <div className="px-3 pb-1.5">
            {entry.place && (
              <a
                href={placeUrl(entry.place)}
                target="_blank"
                rel="noreferrer"
                className="block truncate text-sm text-accent underline underline-offset-2"
              >
                {entry.place}
              </a>
            )}
            {entry.item?.note && <p className="mt-1 text-sm break-words text-muted">{entry.item.note}</p>}
            <div className="flex flex-wrap gap-x-5 text-sm">
              {entry.place && (
                <a href={directionsUrl(entry.place)} target="_blank" rel="noreferrer" className={`${action} font-semibold text-accent`}>
                  Chỉ đường
                </a>
              )}
              {entry.item && onEdit && (
                <>
                  <button type="button" onClick={() => onEdit(entry.item!)} className={`${action} font-semibold text-accent`}>
                    Sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Xoá "${entry.title}"?`)) removeItineraryItem(trip.id, entry.item!.id);
                    }}
                    className={`${action} font-medium text-danger`}
                  >
                    Xoá
                  </button>
                </>
              )}
              {previousPlace && entry.place && previousPlace !== entry.place && (
                <a href={directionsUrl(entry.place, previousPlace)} target="_blank" rel="noreferrer" className={`${action} font-medium text-accent`}>
                  Đường đi từ điểm trước
                </a>
              )}
              {entry.source === "transport" && trip.role === "owner" && (
                <span className={`${action} text-xs text-muted`}>Sửa ở tab Chuyến đi</span>
              )}
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

function GapRow({ gap, onPlan }: { gap: Gap; onPlan?: () => void }) {
  return (
    <li className="flex gap-2">
      <Rail at={gap.start} quiet />
      <button
        type="button"
        onClick={onPlan}
        disabled={!onPlan}
        className="mb-1 min-w-0 flex-1 rounded-[14px] border-[1.5px] border-dashed border-muted/50 px-3 py-2.5 text-left"
      >
        <span className="block text-sm font-semibold">Trống {formatDuration(gap.minutes)}</span>
        <span className="block text-xs text-muted">
          {time(gap.start)}–{time(gap.end)}
          {onPlan && " · Chạm để lên kế hoạch"}
        </span>
      </button>
    </li>
  );
}

/* ---------- tab ---------- */

export function ItineraryTab({ trip, start }: { trip: Trip; start?: { day: string; id: string } }) {
  const now = useNow();
  const canEdit = trip.role !== "member";
  const days = tripDays(trip.startDate, trip.endDate);
  const today = now ? toLocal(new Date(now)).slice(0, 10) : "";
  const [picked, setPicked] = useState<string | null>(start?.day ?? null);
  // undefined: nobody has tapped a stop on this day yet, so the next one is open.
  const [opened, setOpened] = useState<string | null | undefined>(start?.id);
  const strip = useRef<HTMLDivElement>(null);
  const day = picked && days.includes(picked) ? picked : days.includes(today) ? today : days[0];
  const [draft, setDraft] = useState<Draft | null>(null);
  const [importing, setImporting] = useState(false);

  const entries = dayEntries(trip, day);
  const nowText = now ? toLocal(new Date(now)) : "";
  const openId = opened === undefined ? (entries.find((e) => e.start > nowText) ?? entries[0])?.id : opened;
  const gaps = findGaps(entries, day);
  const rows = [
    ...entries.map((e) => ({ start: e.start, entry: e, gap: undefined })),
    ...gaps.map((g) => ({ start: g.start, entry: undefined, gap: g })),
  ].sort((a, b) => a.start.localeCompare(b.start) || (a.gap ? -1 : 1));
  const route = routeUrl(entries.map((e) => e.endPlace));

  // Long trips: bring the chosen day (today, at first) to the middle of the strip.
  useLayoutEffect(() => {
    const box = strip.current;
    const chosen = box?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (box && chosen) box.scrollLeft = chosen.offsetLeft - (box.clientWidth - chosen.offsetWidth) / 2;
  }, [day]);

  const planGap = (gap: Gap) => {
    const end = shiftHours(gap.start, 1) < gap.end ? shiftHours(gap.start, 1) : gap.end;
    setDraft(draftFor(day, gap.start, end));
  };
  const addNew = () => {
    const last = entries[entries.length - 1];
    const start = last && last.end.slice(0, 10) === day ? last.end : `${day}T09:00`;
    const end = shiftHours(start, 1);
    setDraft(draftFor(day, start, end.slice(0, 10) === day ? end : `${day}T23:59`));
  };

  // Place of the closest earlier entry that has one, for "directions from previous stop".
  const previousPlace = new Map<string, string | undefined>();
  entries.forEach((e, i) => {
    previousPlace.set(e.id, entries.slice(0, i).findLast((p) => p.endPlace)?.endPlace);
  });

  return (
    <div className="space-y-4">
      <div ref={strip} className="relative flex gap-1.5 overflow-x-auto rounded-[15px] max-lg:[scrollbar-width:none]">
        {days.map((d, i) => {
          const busy = dayEntries(trip, d).length;
          return (
            <button
              key={d}
              type="button"
              onClick={() => {
                setPicked(d);
                setOpened(undefined);
                setDraft(null);
              }}
              aria-pressed={d === day}
              className={`min-w-[92px] flex-1 shrink-0 rounded-[15px] px-3 py-2 text-center ${
                d === day ? "bg-brand text-on-brand" : "text-muted"
              }`}
            >
              <span className="block text-xs">Ngày {i + 1}</span>
              <span className={`block text-[15px] font-bold whitespace-nowrap ${d === day ? "" : "text-fg"}`}>{formatDate(d)}</span>
              <span className="block text-xs">{busy ? `${busy} mục` : "trống"}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop: the day on the left, adding and importing beside it. */}
      <div className={`flex flex-col gap-4 ${canEdit ? twoColumnClass : ""}`}>
        <div className="flex items-center justify-between gap-2 px-1.5 text-sm">
          <p className="text-muted">
            {entries.length} mục · {gaps.length} khoảng trống ({DAY_START}–{DAY_END})
          </p>
          {route && (
            <a href={route} target="_blank" rel="noreferrer" className="shrink-0 font-semibold text-accent">
              Tuyến cả ngày ↗
            </a>
          )}
        </div>

        {canEdit && draft && !draft.editingId && (
          <div className={sideColumnClass}>
            <ItineraryForm trip={trip} initial={draft} onDone={() => setDraft(null)} />
          </div>
        )}

        <ul className="space-y-1">
          {rows.map((r) => {
            if (r.gap) return <GapRow key={`gap-${r.gap.start}`} gap={r.gap} onPlan={canEdit ? () => planGap(r.gap!) : undefined} />;
            const e = r.entry!;
            if (canEdit && draft?.editingId === e.id)
              return (
                <li key={e.id}>
                  <ItineraryForm trip={trip} initial={draft} onDone={() => setDraft(null)} />
                </li>
              );
            return (
              <EntryRow
                key={e.id}
                trip={trip}
                entry={e}
                previousPlace={previousPlace.get(e.id)}
                open={openId === e.id}
                onToggle={() => setOpened(openId === e.id ? null : e.id)}
                onEdit={canEdit ? (item) => setDraft(draftFromItem(item)) : undefined}
              />
            );
          })}
        </ul>

        {canEdit && importing && !(draft && !draft.editingId) && (
          <div className={sideColumnClass}>
            <ItineraryImport trip={trip} onClose={() => setImporting(false)} />
          </div>
        )}

        {canEdit && !draft && !importing && (
          <div className={`space-y-1 ${sideColumnClass}`}>
            <button
              type="button"
              onClick={addNew}
              className="btn-brand flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-bold"
            >
              <PlusIcon size={18} />
              Thêm hoạt động
            </button>
            <button
              type="button"
              onClick={() => setImporting(true)}
              className="min-h-11 w-full text-sm font-semibold text-accent"
            >
              Nhập nhiều hoạt động từ Excel / CSV
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
