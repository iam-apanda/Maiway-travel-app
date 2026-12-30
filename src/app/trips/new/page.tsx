"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DesktopShell } from "@/components/DesktopShell";
import { TransportForm } from "@/components/TransportForm";
import { SeasonBackground } from "@/components/SceneBackground";
import { ChevronLeft } from "@/components/icons";
import { Chip, Field, circleButtonClass, inputClass } from "@/components/ui";
import { formatDateTime } from "@/lib/datetime";
import { buildPackingFrom } from "@/lib/generate";
import { closestTemplate, usePackingTemplates } from "@/lib/packingTemplates";
import { createTrip } from "@/lib/store";
import { MODE_LABEL, TAG_LABEL, MAX_TRIP_TAGS, TRAVEL_TYPE_LABEL, toggleTripTag, tripTagBlocked } from "@/lib/templates";
import type { Transport, TravelType, TripTag } from "@/lib/types";

const TYPES = Object.keys(TRAVEL_TYPE_LABEL) as TravelType[];
const TAGS = Object.keys(TAG_LABEL) as TripTag[];

export default function NewTripPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [travelType, setTravelType] = useState<TravelType>("solo");
  const [tags, setTags] = useState<TripTag[]>([]);
  const [members, setMembers] = useState<string[]>(["Mình"]);
  const [memberInput, setMemberInput] = useState("");
  const [transports, setTransports] = useState<Omit<Transport, "id">[]>([]);
  const [error, setError] = useState("");
  const templates = usePackingTemplates();
  const saved = closestTemplate(templates, tags);
  // Use the saved list unless the user opts out for this trip.
  const [skipSaved, setSkipSaved] = useState(false);
  const useSaved = !!saved && !skipSaved;

  const toggleTag = (tag: TripTag) => setTags((cur) => toggleTripTag(cur, tag));

  const addMember = () => {
    const n = memberInput.trim();
    if (n && !members.includes(n)) setMembers([...members, n]);
    setMemberInput("");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Hãy đặt tên cho chuyến đi.");
    if (!startDate || !endDate) return setError("Hãy chọn ngày đi và ngày về.");
    if (endDate < startDate) return setError("Ngày về phải sau ngày đi.");
    const id = createTrip({
      name: name.trim(),
      destination: destination.trim(),
      startDate,
      endDate,
      travelType,
      tags,
      memberNames: travelType === "solo" ? ["Mình"] : members,
      transports,
      packing: useSaved && saved ? buildPackingFrom(saved, tags) : undefined,
    });
    router.push(`/trips/${id}`);
  };

  return (
    <DesktopShell active="new">
      <main className="[--muted:#35505a] lg:max-w-5xl">
        <SeasonBackground soft />
        <header className="mb-6 flex items-center gap-3 pt-2">
          <Link href="/" aria-label="Quay lại" className={`${circleButtonClass} lg:hidden`}>
            <ChevronLeft />
          </Link>
          <h1 className="flex-1 pr-14 text-center text-lg font-bold lg:pr-0 lg:text-left lg:text-[28px] lg:font-extrabold">Chuyến đi mới</h1>
        </header>

        <form
          onSubmit={submit}
          className="flex flex-col gap-6 lg:glass-panel lg:grid lg:grid-cols-2 lg:gap-x-8 lg:rounded-[28px] lg:p-6"
        >
          <div className="space-y-6">
            <section className="space-y-4">
              <Field label="Tên chuyến đi">
                <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Đà Nẵng hè 2027" />
              </Field>
              <Field label="Điểm đến">
                <input className={inputClass} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Đà Nẵng, Hội An" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Ngày đi">
                  <input type="date" className={inputClass} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </Field>
                <Field label="Ngày về">
                  <input type="date" className={inputClass} value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
                </Field>
              </div>
            </section>

            <section>
              <h2 className="mb-2 text-sm font-medium text-muted">Đi cùng ai</h2>
              <div className="flex flex-wrap gap-2">
                {TYPES.map((t) => (
                  <Chip key={t} selected={travelType === t} onClick={() => setTravelType(t)}>
                    {TRAVEL_TYPE_LABEL[t]}
                  </Chip>
                ))}
              </div>
              {travelType !== "solo" && (
                <div className="mt-3 rounded-[20px] card p-4">
                  <p className="mb-2 text-sm text-muted">Thành viên (dùng để chia chi phí sau này)</p>
                  <div className="mb-3 flex flex-wrap gap-2">
                    {members.map((m) => (
                      <span key={m} className="flex items-center gap-1 rounded-full bg-accent-soft py-1.5 pr-2 pl-3 text-sm text-accent">
                        {m}
                        {m !== "Mình" && (
                          <button
                            type="button"
                            aria-label={`Xoá ${m}`}
                            onClick={() => setMembers(members.filter((x) => x !== m))}
                            className="px-1"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      className={inputClass}
                      value={memberInput}
                      onChange={(e) => setMemberInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addMember();
                        }
                      }}
                      placeholder="Tên thành viên"
                    />
                    <button type="button" onClick={addMember} className="shrink-0 rounded-xl border border-line px-4 font-medium">
                      Thêm
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section>
              <h2 className="mb-1 text-sm font-medium text-muted">
                Kiểu chuyến đi · {tags.length}/{MAX_TRIP_TAGS}
              </h2>
              <p className="mb-2 text-xs text-muted">
                Chọn tối đa {MAX_TRIP_TAGS}, ví dụ vừa Trong nước vừa Đi biển. App sẽ thêm đồ dùng đặc thù vào danh sách mang theo.
              </p>
              <div className="flex flex-wrap gap-2">
                {TAGS.map((t) => (
                  <Chip key={t} selected={tags.includes(t)} disabled={tripTagBlocked(tags, t)} onClick={() => toggleTag(t)}>
                    {TAG_LABEL[t]}
                  </Chip>
                ))}
              </div>
            </section>

          </div>

          <div className="space-y-6">
            {saved && (
              <label className="card flex cursor-pointer items-start gap-3 rounded-[20px] p-4">
                <input
                  type="checkbox"
                  checked={useSaved}
                  onChange={(e) => setSkipSaved(!e.target.checked)}
                  className="mt-0.5 size-5 shrink-0 accent-[var(--brand-strong)]"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">Dùng danh sách đồ bạn đã lưu</span>
                  <span className="text-sm text-muted">
                    {saved.items.length} món, lưu cho chuyến{" "}
                    {saved.tags.length ? saved.tags.map((t) => TAG_LABEL[t]).join(" · ") : "không chọn kiểu"}
                    {tags.some((t) => !saved.tags.includes(t)) && ", cộng thêm đồ cho kiểu mới chọn"}.
                  </span>
                </span>
              </label>
            )}

            <section>
              <h2 className="mb-1 text-sm font-medium text-muted">Di chuyển</h2>
              <p className="mb-2 text-xs text-muted">
                Mỗi chặng sẽ tự tạo nhắc việc: check-in, kiểm tra hành lý, đặt xe ra ga/sân bay…
              </p>
              {transports.length > 0 && (
                <ul className="mb-3 space-y-2">
                  {transports.map((t, i) => (
                    <li key={i} className="flex items-center justify-between gap-2 rounded-xl card px-3.5 py-2.5 text-sm">
                      <span>
                        <b>{MODE_LABEL[t.mode]}</b> {[t.from, t.to].filter(Boolean).join(" → ")}
                        <span className="block text-muted">{formatDateTime(t.departAt)}</span>
                      </span>
                      <button
                        type="button"
                        aria-label="Xoá chặng"
                        onClick={() => setTransports(transports.filter((_, j) => j !== i))}
                        className="px-2 text-lg text-muted"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <TransportForm defaultDate={startDate} onAdd={(t) => setTransports([...transports, t])} />
            </section>
          </div>

          {error && <p className="rounded-xl lg:col-span-2 bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>}

          <button type="submit" className="btn-brand flex h-12 w-full items-center justify-center rounded-[14px] text-[15px] font-semibold lg:col-span-2 lg:w-64 lg:justify-self-end">
            Tạo chuyến đi
          </button>
        </form>
      </main>
    </DesktopShell>
  );
}
