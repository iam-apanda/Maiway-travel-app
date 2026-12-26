"use client";

import { useState } from "react";
import { MODE_LABEL } from "@/lib/templates";
import type { Transport, TransportMode } from "@/lib/types";
import { Chip, Field, inputClass } from "./ui";

const MODES = Object.keys(MODE_LABEL) as TransportMode[];

export function TransportForm({
  defaultDate,
  initial,
  onAdd,
  onCancel,
}: {
  defaultDate: string;
  /** Set when editing an existing leg */
  initial?: Omit<Transport, "id">;
  onAdd: (t: Omit<Transport, "id">) => void;
  onCancel?: () => void;
}) {
  const [mode, setMode] = useState<TransportMode>(initial?.mode ?? "flight");
  const [from, setFrom] = useState(initial?.from ?? "");
  const [to, setTo] = useState(initial?.to ?? "");
  const [picked, setPicked] = useState(initial?.departAt ?? "");
  // Until the user picks a time, follow the trip's start date (which may be filled in later).
  const departAt = picked || (defaultDate ? `${defaultDate}T08:00` : "");
  const setDepartAt = setPicked;

  return (
    <div className="space-y-3 rounded-[20px] card p-4">
      <div className="flex flex-wrap gap-2">
        {MODES.map((m) => (
          <Chip key={m} selected={mode === m} onClick={() => setMode(m)}>
            {MODE_LABEL[m]}
          </Chip>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Từ">
          <input className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Hà Nội" />
        </Field>
        <Field label="Đến">
          <input className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} placeholder="Đà Nẵng" />
        </Field>
      </div>
      <Field label="Giờ khởi hành">
        <input
          type="datetime-local"
          className={inputClass}
          value={departAt}
          onChange={(e) => setDepartAt(e.target.value)}
        />
      </Field>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!departAt}
          onClick={() => {
            onAdd({ ...initial, mode, from: from.trim(), to: to.trim(), departAt });
            if (initial) return;
            setFrom("");
            setTo("");
          }}
          className="btn-brand flex h-12 flex-1 items-center justify-center rounded-[14px] text-[15px] font-semibold disabled:opacity-50"
        >
          {initial ? "Lưu chặng" : "Thêm chặng"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="h-12 rounded-[14px] border-[1.5px] border-brand-strong px-4 text-[15px] font-semibold text-brand-strong">
            Huỷ
          </button>
        )}
      </div>
    </div>
  );
}
