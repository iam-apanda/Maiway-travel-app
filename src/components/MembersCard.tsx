"use client";

import { useState } from "react";
import { Chip, inputClass } from "@/components/ui";
import { toLocal } from "@/lib/datetime";
import { memberInUse } from "@/lib/money";
import { addMember, removeMembers, setTravelType } from "@/lib/store";
import { TRAVEL_TYPE_LABEL } from "@/lib/templates";
import type { TravelType, Trip } from "@/lib/types";
import { useNow } from "@/lib/useNow";

const TYPES = Object.keys(TRAVEL_TYPE_LABEL) as TravelType[];

/** Travel type and members, editable by the owner until the trip is over. */
export function MembersCard({ trip }: { trip: Trip }) {
  const now = useNow();
  const today = now ? toLocal(new Date(now)).slice(0, 10) : "";
  const ended = today !== "" && today > trip.endDate;
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  const others = trip.members.filter((m) => !m.isMe);
  const used = (id: string) => memberInUse(trip.expenses, id);

  if (ended || trip.role !== "owner")
    return (
      <section className="space-y-1 rounded-[20px] card p-4 text-sm">
        <p>
          <span className="text-muted">Đi cùng: </span>
          {TRAVEL_TYPE_LABEL[trip.travelType]}
        </p>
        {trip.members.length > 1 && (
          <p>
            <span className="text-muted">Thành viên: </span>
            {trip.members.map((m) => m.name).join(", ")}
          </p>
        )}
        {ended && (
          <p className="pt-1 text-xs text-muted">Chuyến đi đã kết thúc nên không đổi người đi cùng được nữa.</p>
        )}
      </section>
    );

  const pickType = (type: TravelType) => {
    setMessage("");
    if (type === trip.travelType) return;
    if (type === "solo" && others.length > 0) {
      const joined = others.filter((m) => m.hasAccount);
      if (joined.length > 0)
        return setMessage(
          `${joined.map((m) => m.name).join(", ")} đang dùng chuyến này. Xoá họ ở mục “Cùng dùng chuyến này” trước khi chuyển sang đi một mình.`,
        );
      const busy = others.filter((m) => used(m.id));
      if (busy.length > 0)
        return setMessage(
          `${busy.map((m) => m.name).join(", ")} đã có trong khoản chi. Sửa hoặc xoá các khoản đó trước khi chuyển sang đi một mình.`,
        );
      if (!confirm(`Bỏ ${others.map((m) => m.name).join(", ")} khỏi chuyến đi?`)) return;
      removeMembers(
        trip.id,
        others.map((m) => m.id),
      );
    }
    setTravelType(trip.id, type);
  };

  const add = () => {
    const n = name.trim();
    setMessage("");
    if (!n) return;
    if (trip.members.some((m) => [m.name, m.savedName].some((x) => x.toLowerCase() === n.toLowerCase())))
      return setMessage(`Đã có "${n}" trong chuyến đi.`);
    addMember(trip.id, n);
    setName("");
    if (trip.expenses.some((e) => e.category !== "settle"))
      setMessage(`Đã thêm ${n}. Các khoản chi trước đó chưa chia cho ${n}; mở từng khoản ở tab Chi phí để thêm nếu cần.`);
  };

  const remove = (id: string, memberName: string) => {
    setMessage("");
    if (used(id))
      return setMessage(`${memberName} đã có trong khoản chi. Sửa hoặc xoá các khoản đó trước khi bỏ ${memberName}.`);
    removeMembers(trip.id, [id]);
  };

  return (
    <section className="space-y-3 rounded-[20px] card p-4">
      <div>
        <h2 className="mb-2 text-sm font-medium text-muted">Đi cùng ai</h2>
        <div className="flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <Chip key={t} selected={trip.travelType === t} onClick={() => pickType(t)}>
              {TRAVEL_TYPE_LABEL[t]}
            </Chip>
          ))}
        </div>
      </div>

      {trip.travelType !== "solo" && (
        <div>
          <p className="mb-2 text-sm text-muted">Thành viên (dùng để chia chi phí)</p>
          <div className="mb-3 flex flex-wrap gap-2">
            {trip.members.map((m) => (
              <span key={m.id} className="flex items-center gap-1 rounded-full bg-accent-soft py-1.5 pr-2 pl-3 text-sm text-accent">
                {m.name}
                {!m.hasAccount && !m.isMe && (
                  <button type="button" aria-label={`Bỏ ${m.name}`} onClick={() => remove(m.id, m.name)} className="px-1">
                    ×
                  </button>
                )}
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
              placeholder="Tên thành viên"
            />
            <button type="button" onClick={add} className="shrink-0 rounded-xl border border-line px-4 font-medium">
              Thêm
            </button>
          </div>
        </div>
      )}

      {message && <p className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-sm text-warn">{message}</p>}
    </section>
  );
}
