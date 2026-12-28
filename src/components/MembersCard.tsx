"use client";

import { useState } from "react";
import { Chip, inputClass } from "@/components/ui";
import { toLocal } from "@/lib/datetime";
import { expenseTitle, expensesBlockingRemoval } from "@/lib/money";
import { addMember, removeMembers, setTravelType } from "@/lib/store";
import { TRAVEL_TYPE_LABEL } from "@/lib/templates";
import type { Member, TravelType, Trip } from "@/lib/types";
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

  /** Takes people out of the trip and of every split, after asking; says why when that is not possible. */
  const removePeople = (people: Member[]): boolean => {
    const ids = people.map((m) => m.id);
    const names = people.map((m) => m.name).join(", ");
    const blocking = expensesBlockingRemoval(trip.expenses, ids);
    if (blocking.length > 0) {
      const titles = [...new Set(blocking.map((e) => `“${expenseTitle(trip, e)}”`))];
      const more = titles.length > 3 ? ` và ${titles.length - 3} khoản khác` : "";
      setMessage(
        `${names} đang là người trả hoặc người chia duy nhất của ${titles.slice(0, 3).join(", ")}${more}. Sửa hoặc xoá các khoản đó ở tab Chi phí trước.`,
      );
      return false;
    }
    const shared = trip.expenses.filter((e) => e.splitAmong.some((id) => ids.includes(id))).length;
    const effect = shared > 0 ? ` ${shared} khoản chi sẽ được chia lại cho những người còn lại.` : "";
    if (!confirm(`Bỏ ${names} khỏi chuyến đi?${effect}`)) return false;
    removeMembers(trip.id, ids);
    return true;
  };

  const remove = (m: Member) => {
    setMessage("");
    removePeople([m]);
  };

  const chips = (
    <div className="flex flex-wrap gap-2">
      {trip.members.map((m) => (
        <span key={m.id} className="flex items-center gap-1 rounded-full bg-accent-soft py-1.5 pr-2 pl-3 text-sm text-accent">
          {m.name}
          {!m.hasAccount && !m.isMe && (
            <button type="button" aria-label={`Bỏ ${m.name}`} onClick={() => remove(m)} className="-my-1.5 min-h-11 px-2">
              ×
            </button>
          )}
        </span>
      ))}
    </div>
  );

  if (ended || trip.role !== "owner")
    return (
      <section className="space-y-1 rounded-[20px] card p-4 text-sm">
        <p>
          <span className="text-muted">Đi cùng: </span>
          {TRAVEL_TYPE_LABEL[trip.travelType]}
        </p>
        {trip.members.length > 1 &&
          (trip.role === "owner" ? (
            <div className="space-y-2 pt-1">
              <p className="text-muted">Thành viên</p>
              {chips}
            </div>
          ) : (
            <p>
              <span className="text-muted">Thành viên: </span>
              {trip.members.map((m) => m.name).join(", ")}
            </p>
          ))}
        {ended && (
          <p className="pt-1 text-xs text-muted">
            Chuyến đi đã kết thúc nên không thêm người được nữa
            {trip.role === "owner" && trip.members.length > 1 ? "; bạn vẫn bỏ được người chưa dùng tài khoản" : ""}.
          </p>
        )}
        {message && <p className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-warn">{message}</p>}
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
      if (!removePeople(others)) return;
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
          <div className="mb-3">{chips}</div>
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
