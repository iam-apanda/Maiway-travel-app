"use client";

import { useState } from "react";
import { NUDGE_HOURS, nudgeTask } from "@/lib/sharing";
import { assignTask } from "@/lib/store";
import type { Member, Task, Trip } from "@/lib/types";

export function AssigneeSelect({
  members,
  value,
  onChange,
  className,
  label,
}: {
  members: Member[];
  value: string | undefined;
  onChange: (memberId: string | undefined) => void;
  className: string;
  /** Only when there is no visible label around it */
  label?: string;
}) {
  return (
    <select aria-label={label} className={className} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)}>
      <option value="">Chưa giao ai</option>
      {members.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  );
}

/** Who is in charge of a task, and a button for everyone else to nudge them. */
export function TaskAssignee({ trip, task, now }: { trip: Trip; task: Task; now: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const person = trip.members.find((m) => m.id === task.assigneeId);
  const canAssign = trip.role !== "member" && trip.members.length > 1 && !task.done;
  if (!person && !canAssign) return null;

  // Someone without an account has nowhere to receive a nudge.
  const canNudge = !task.done && !!person?.hasAccount && !person.isMe;
  const waiting = !!task.nudgedAt && now > 0 && now - new Date(task.nudgedAt).getTime() < NUDGE_HOURS * 3_600_000;
  const nudge = async () => {
    setBusy(true);
    setError((await nudgeTask(task.id)) ?? "");
    setBusy(false);
  };

  return (
    <div className="mt-1">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <span className="flex min-h-11 min-w-0 items-center gap-1 text-[13px] text-muted">
          <span className="shrink-0">Phụ trách:</span>
          {canAssign ? (
            <AssigneeSelect
              label={`Người phụ trách: ${task.text}`}
              members={trip.members}
              value={task.assigneeId}
              onChange={(id) => assignTask(trip.id, task.id, id)}
              className={`min-h-11 max-w-40 truncate bg-transparent font-semibold ${person ? "text-accent" : "text-muted"}`}
            />
          ) : (
            <b className="truncate font-semibold text-accent">{person?.name}</b>
          )}
        </span>
        {canNudge && (
          <button
            type="button"
            onClick={nudge}
            disabled={busy || waiting}
            className="min-h-11 max-w-full truncate rounded-[14px] bg-sun-soft px-3.5 text-sm font-semibold text-warn disabled:opacity-60"
          >
            {waiting ? `Đã giục ${person.name}` : busy ? "Đang giục…" : `Giục ${person.name}`}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
