"use client";

import { useState } from "react";
import { MODE_LABEL } from "@/lib/templates";
import type { Transport, TransportMode } from "@/lib/types";
import { Chip, Field, inputClass } from "./ui";

const MODES = Object.keys(MODE_LABEL) as TransportMode[];

export function TransportForm({
  defaultDate,
  onAdd,
  onCancel,
}: {
  defaultDate: string;
  onAdd: (t: Omit<Transport, "id">) => void;
  onCancel?: () => void;
}) {
  const [mode, setMode] = useState<TransportMode>("flight");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [picked, setPicked] = useState("");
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
            onAdd({ mode, from: from.trim(), to: to.trim(), departAt });
            setFrom("");
            setTo("");
          }}
          className="btn-brand flex h-12 flex-1 items-center justify-center rounded-[14px] text-[15px] font-semibold disabled:opacity-50"
        >
          Thêm chặng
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
