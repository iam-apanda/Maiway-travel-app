"use client";

import { useState } from "react";
import { PinIcon, PlaneIcon, PlusIcon } from "@/components/icons";
import { ItineraryImport } from "@/components/ItineraryImport";
import { Chip, Field, IconBadge, inputClass, sideColumnClass, twoColumnClass } from "@/components/ui";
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

function EntryCard({
  trip,
  entry,
  previousPlace,
  onEdit,
}: {
  trip: Trip;
  entry: TimelineEntry;
  previousPlace?: string;
  /** Unset when the user may only view */
  onEdit?: (item: ItineraryItem) => void;
}) {
  const showLeg = previousPlace && entry.place && previousPlace !== entry.place;
  return (
    <li className="relative">
      {showLeg && (
        <a
          href={directionsUrl(entry.place, previousPlace)}
          target="_blank"
          rel="noreferrer"
          className="ml-14 inline-flex min-h-11 items-center pl-1 text-xs font-medium text-accent"
        >
          ↓ Đường đi từ điểm trước
        </a>
      )}
      <div className="flex gap-3">
        <div className="flex w-11 shrink-0 flex-col items-center pt-3.5">
          <span className="text-[13px] font-bold text-accent tabular-nums">{time(entry.start)}</span>
          <span className="journey-line mt-1.5 min-h-5 w-0.5 flex-1" aria-hidden />
        </div>
        <div
          className={`card min-w-0 flex-1 rounded-[20px] p-3.5 ${
            entry.isFixed ? "ring-1 ring-brand-strong" : ""
          } flex items-start gap-3`}
        >
          <IconBadge>{entry.source === "transport" ? <PlaneIcon /> : <PinIcon />}</IconBadge>
          <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <p className="min-w-0 flex-1 font-semibold">{entry.title}</p>
            <span
              className={`shrink-0 rounded-lg px-2 py-0.5 text-xs font-semibold ${
                entry.isFixed ? "bg-brand/15 text-accent" : "bg-line text-muted"
              }`}
            >
              {entry.isFixed ? "Cố định" : "Linh hoạt"}
            </span>
          </div>
          <p className="text-xs text-muted">
            {time(entry.start)}–{time(entry.end)}
            {entry.source === "transport" && " · giờ khởi hành"}
          </p>
          {entry.place && (
            <a
              href={placeUrl(entry.place)}
              target="_blank"
              rel="noreferrer"
              className="mt-1 block truncate text-sm text-accent underline-offset-2 hover:underline"
            >
              {entry.place}
            </a>
          )}
          {entry.item?.note && <p className="mt-1 text-sm text-muted">{entry.item.note}</p>}
          <div className="mt-1 -mb-2 flex flex-wrap gap-x-5 text-sm">
            {entry.place && (
              <a href={directionsUrl(entry.place)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-medium text-accent">
                Chỉ đường
              </a>
            )}
            {entry.item && onEdit && (
              <>
                <button type="button" onClick={() => onEdit(entry.item!)} className="inline-flex min-h-11 items-center font-semibold text-accent">
                  Sửa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`Xoá "${entry.title}"?`)) removeItineraryItem(trip.id, entry.item!.id);
                  }}
                  className="inline-flex min-h-11 items-center font-medium text-danger"
                >
                  Xoá
                </button>
              </>
            )}
            {entry.source === "transport" && trip.role === "owner" && (
              <span className="inline-flex min-h-11 items-center text-xs text-muted">Sửa ở tab Chuyến đi</span>
            )}
          </div>
          </div>
        </div>
      </div>
    </li>
  );
}

function GapCard({ gap, onPlan }: { gap: Gap; onPlan?: () => void }) {
  return (
    <li className="flex gap-3">
      <div className="w-11 shrink-0 pt-3 text-center text-[13px] text-muted tabular-nums">{time(gap.start)}</div>
      <button
        type="button"
        onClick={onPlan}
        disabled={!onPlan}
        className="flex-1 rounded-[20px] border border-dashed border-warn/60 bg-warn-soft/80 p-3 text-left"
      >
        <p className="text-sm font-semibold text-warn">Trống {formatDuration(gap.minutes)}</p>
        <p className="text-xs text-muted">
          {time(gap.start)}–{time(gap.end)}
          {onPlan && " · Chạm để lên kế hoạch"}
        </p>
      </button>
    </li>
  );
}

/* ---------- tab ---------- */

export function ItineraryTab({ trip }: { trip: Trip }) {
  const now = useNow();
  const canEdit = trip.role !== "member";
  const days = tripDays(trip.startDate, trip.endDate);
  const today = now ? toLocal(new Date(now)).slice(0, 10) : "";
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked && days.includes(picked) ? picked : days.includes(today) ? today : days[0];
  const [draft, setDraft] = useState<Draft | null>(null);
  const [importing, setImporting] = useState(false);

  const entries = dayEntries(trip, day);
  const gaps = findGaps(entries, day);
  const rows = [
    ...entries.map((e) => ({ start: e.start, entry: e, gap: undefined })),
    ...gaps.map((g) => ({ start: g.start, entry: undefined, gap: g })),
  ].sort((a, b) => a.start.localeCompare(b.start) || (a.gap ? -1 : 1));
  const route = routeUrl(entries.map((e) => e.endPlace));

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
      <div className="glass-nav flex gap-2 overflow-x-auto rounded-[20px] p-1.5">
        {days.map((d, i) => {
          const busy = dayEntries(trip, d).length;
          return (
            <button
              key={d}
              type="button"
              onClick={() => {
                setPicked(d);
                setDraft(null);
              }}
              aria-pressed={d === day}
              className={`min-w-[92px] flex-1 shrink-0 rounded-[15px] px-3 py-2 text-center ${
                d === day ? "bg-brand text-on-brand" : "text-muted"
              }`}
            >
              <span className="block text-xs opacity-80">Ngày {i + 1}</span>
              <span className="block text-[15px] font-bold">{formatDate(d)}</span>
              <span className="block text-xs opacity-80">{busy ? `${busy} mục` : "trống"}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop: the day on the left, adding and importing beside it. */}
      <div className={`flex flex-col gap-4 ${canEdit ? twoColumnClass : ""}`}>
        <div className="flex items-center justify-between gap-2 text-sm">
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

        <ul className="space-y-3">
          {rows.map((r) => {
            if (r.gap) return <GapCard key={`gap-${r.gap.start}`} gap={r.gap} onPlan={canEdit ? () => planGap(r.gap!) : undefined} />;
            const e = r.entry!;
            if (canEdit && draft?.editingId === e.id)
              return (
                <li key={e.id}>
                  <ItineraryForm trip={trip} initial={draft} onDone={() => setDraft(null)} />
                </li>
              );
            return (
              <EntryCard
                key={e.id}
                trip={trip}
                entry={e}
                previousPlace={previousPlace.get(e.id)}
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
