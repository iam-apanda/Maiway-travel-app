"use client";

import { useState } from "react";
import { Chip, Field, inputClass, primaryButtonClass } from "@/components/ui";
import { updateTrip } from "@/lib/store";
import { TAG_LABEL, MAX_TRIP_TAGS, TRAVEL_TYPE_LABEL, toggleTripTag, tripTagBlocked } from "@/lib/templates";
import type { TravelType, Trip, TripTag } from "@/lib/types";

const TYPES = Object.keys(TRAVEL_TYPE_LABEL) as TravelType[];
const TAGS = Object.keys(TAG_LABEL) as TripTag[];

/** Edits a trip's name, destination, dates, who it is with and its kind. */
export function TripEditForm({ trip, onDone }: { trip: Trip; onDone: () => void }) {
  const [name, setName] = useState(trip.name);
  const [destination, setDestination] = useState(trip.destination);
  const [startDate, setStartDate] = useState(trip.startDate);
  const [endDate, setEndDate] = useState(trip.endDate);
  const [travelType, setTravelType] = useState<TravelType>(trip.travelType);
  const [tags, setTags] = useState<TripTag[]>(trip.tags);
  const [error, setError] = useState("");

  const outside = trip.itinerary.filter((i) => {
    const day = i.startAt.slice(0, 10);
    return startDate && endDate && (day < startDate || day > endDate);
  }).length;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Hãy đặt tên cho chuyến đi.");
    if (!startDate || !endDate) return setError("Hãy chọn ngày đi và ngày về.");
    if (endDate < startDate) return setError("Ngày về phải sau ngày đi.");
    updateTrip(trip.id, { name: name.trim(), destination: destination.trim(), startDate, endDate, travelType, tags });
    onDone();
  };

  return (
    <form onSubmit={save} className="card flex flex-col gap-4 rounded-[20px] p-4">
      <h2 className="text-lg font-bold">Sửa chuyến đi</h2>
      <Field label="Tên chuyến đi">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Điểm đến">
        <input className={inputClass} value={destination} onChange={(e) => setDestination(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Ngày đi">
          <input type="date" className={inputClass} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </Field>
        <Field label="Ngày về">
          <input type="date" className={inputClass} value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
        </Field>
      </div>
      {outside > 0 && (
        <p className="rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">
          {outside} hoạt động nằm ngoài ngày mới sẽ không hiện trong lịch trình cho tới khi bạn đổi ngày của chúng.
        </p>
      )}
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-muted">Đi cùng ai</span>
        <div className="flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <Chip key={t} selected={travelType === t} onClick={() => setTravelType(t)}>
              {TRAVEL_TYPE_LABEL[t]}
            </Chip>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-muted">Kiểu chuyến đi · chọn tối đa {MAX_TRIP_TAGS} ({tags.length}/{MAX_TRIP_TAGS})</span>
        <div className="flex flex-wrap gap-2">
          {TAGS.map((t) => (
            <Chip
              key={t}
              selected={tags.includes(t)}
              disabled={tripTagBlocked(tags, t)}
              onClick={() => setTags(toggleTripTag(tags, t))}
            >
              {TAG_LABEL[t]}
            </Chip>
          ))}
        </div>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className={`${primaryButtonClass} flex-1`}>
          Lưu thay đổi
        </button>
        <button
          type="button"
          onClick={onDone}
          className="h-12 rounded-[14px] border-[1.5px] border-brand-strong px-4 text-[15px] font-semibold text-brand-strong"
        >
          Huỷ
        </button>
      </div>
    </form>
  );
}
