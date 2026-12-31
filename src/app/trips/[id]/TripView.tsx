"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { type CSSProperties, useEffect, useState } from "react";
import { DesktopShell } from "@/components/DesktopShell";
import { ExpensesTab } from "@/components/ExpensesTab";
import { PhotosTab } from "@/components/PhotosTab";
import { ChevronLeft, ChevronRight, MapIcon, PencilIcon } from "@/components/icons";
import { ItineraryTab } from "@/components/ItineraryTab";
import { MembersCard } from "@/components/MembersCard";
import { DestinationHeader } from "@/components/SceneBackground";
import { SharingCard, ViewOnlyBar } from "@/components/SharingCard";
import { TaskAssignee, AssigneeSelect } from "@/components/TaskAssignee";
import { TransportForm } from "@/components/TransportForm";
import { TripEditForm } from "@/components/TripEditForm";
import {
  Check,
  Chip,
  Field,
  PlaceTag,
  Progress,
  TABS_ANCHOR,
  circleButtonClass,
  inputClass,
  primaryButtonClass,
  scrollToTabs,
  sideColumnClass,
  twoColumnClass,
} from "@/components/ui";
import { formatDate, formatDateTime, formatRelative, formatShortRange, parseLocal, toLocal } from "@/lib/datetime";
import { DESTINATION_ACCENT, DESTINATION_STORY, destinationType } from "@/lib/destination";
import { isOngoing, nextEntry, tripDays, tripStatus } from "@/lib/itinerary";
import { exactTemplate, removePackingTemplate, savePackingTemplate, usePackingTemplates } from "@/lib/packingTemplates";
import { placeUrl } from "@/lib/maps";
import {
  addPackingItem,
  addSuggestedPacking,
  addTask,
  addTransport,
  deleteTrip,
  removePackingItem,
  removeTask,
  removeTransport,
  setPackingDone,
  setTaskDone,
  updateTransport,
  useSharing,
  useTrip,
} from "@/lib/store";
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  MODE_LABEL,
  TAG_LABEL,
  TRAVEL_TYPE_LABEL,
} from "@/lib/templates";
import type { PackingCategory, PackingItem, Task, Trip } from "@/lib/types";
import { useNow } from "@/lib/useNow";

type Tab = "tasks" | "plan" | "money" | "photos" | "packing" | "info";
const TABS: Tab[] = ["tasks", "plan", "money", "photos", "packing", "info"];

/** True once `el` has scrolled past the top of the screen, so the bar under it is stuck there. */
function useScrolledAway(el: Element | null): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setAway(!entry.isIntersecting && entry.boundingClientRect.top < 8),
      { rootMargin: "-8px 0px 0px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [el]);
  return away;
}

const isDesktop = () => window.matchMedia("(min-width: 1024px)").matches;

/**
 * The trip in the address. Without a connection every trip opens from the saved page
 * /trips/offline, which has no id of its own, so it is read from the address bar.
 */
function useTripId(): string {
  const { id } = useParams<{ id?: string }>();
  if (id) return id;
  return typeof window === "undefined" ? "" : (window.location.pathname.split("/")[2] ?? "");
}

export default function TripView() {
  const id = useTripId();
  const trip = useTrip(id);
  const now = useNow();
  const params = useSearchParams();
  const asked = params.get("tab");
  const [picked, setTab] = useState<Tab | null>(null);
  // ?edit=1 (from the desktop overview) opens the trip editor straight away.
  const [editing, setEditing] = useState(params.get("edit") === "1");
  const [tabsTop, setTabsTop] = useState<HTMLElement | null>(null);
  const stuck = useScrolledAway(tabsTop);
  // The day opened from the "next up" line; the count makes a second tap open it again.
  const [jump, setJump] = useState<{ day: string; count: number } | null>(null);
  // ?tab=… from the home screen shortcuts; otherwise the day plan while travelling.
  const tab: Tab =
    picked ??
    (TABS.includes(asked as Tab) ? (asked as Tab) : trip && now && isOngoing(trip, now) ? "plan" : "tasks");

  if (trip === undefined)
    return (
      <DesktopShell tripId={id}>
        <p className="text-muted">Đang tải…</p>
      </DesktopShell>
    );
  if (trip === null)
    return (
      <DesktopShell>
        <div className="pt-10 text-center">
          <p className="font-semibold">Không tìm thấy chuyến đi này</p>
          <Link href="/" className="mt-3 inline-block text-accent underline">
            Về danh sách chuyến đi
          </Link>
        </div>
      </DesktopShell>
    );

  const owner = trip.role === "owner";
  const tasksLeft = trip.tasks.filter((t) => !t.done).length;
  const packLeft = trip.packing.filter((p) => !p.done).length;
  const days = tripDays(trip.startDate, trip.endDate);
  const dayNo = now && isOngoing(trip, now) ? days.indexOf(toLocal(new Date(now)).slice(0, 10)) + 1 : 0;
  const type = destinationType(trip);

  const selectTab = (key: Tab) => {
    if (key !== "plan") setJump(null);
    setTab(key);
    if (!isDesktop()) scrollToTabs();
  };
  const openDay = (day: string) => {
    setJump((j) => ({ day, count: (j?.count ?? 0) + 1 }));
    setTab("plan");
    scrollToTabs();
  };

  return (
    <DesktopShell tripId={id}>
      <main style={{ "--place": DESTINATION_ACCENT[type] } as CSSProperties} className="lg:relative lg:isolate">
        <DestinationHeader type={type} />
        <PhoneHeader trip={trip} now={now} days={days.length} compact={owner && editing} onEdit={() => setEditing(true)} />
        <header className="mb-3 hidden h-[240px] flex-col justify-end gap-3.5 p-4 [--muted:#35505a] lg:flex">
          <div className="glass-panel flex max-w-xl items-center gap-3 rounded-[20px] px-4 py-3">
            <button
              type="button"
              onClick={() => setEditing(true)}
              disabled={!owner}
              title={owner ? "Sửa chuyến đi" : undefined}
              className="min-w-0 flex-1 rounded-xl text-left"
            >
              <h1 className="truncate text-2xl font-extrabold">{trip.name}</h1>
              <p className="truncate text-sm text-muted">
                {trip.destination && `${trip.destination} · `}
                {formatShortRange(trip.startDate, trip.endDate)} · {days.length} ngày
                {trip.members.length > 1 && ` · ${trip.members.length} người`}
              </p>
            </button>
            {owner && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                aria-label="Sửa chuyến đi"
                className={`${circleButtonClass} text-accent`}
              >
                <PencilIcon />
              </button>
            )}
            {trip.destination && (
              <a
                href={placeUrl(trip.destination)}
                target="_blank"
                rel="noreferrer"
                aria-label={`Xem ${trip.destination} trên bản đồ`}
                className={circleButtonClass}
              >
                <MapIcon />
              </a>
            )}
          </div>
          {dayNo > 0 && (
            <div className="glass-panel flex max-w-xl flex-col gap-1.5 rounded-2xl px-3.5 py-2.5">
              <div className="flex justify-between text-xs text-muted">
                <span>Tiến độ chuyến đi</span>
                <span>
                  Ngày {dayNo} / {days.length}
                </span>
              </div>
              <Progress done={dayNo} total={days.length} />
            </div>
          )}
        </header>

        {owner && editing && (
          <div className="mb-4 lg:max-w-2xl">
            <TripEditForm trip={trip} onDone={() => setEditing(false)} />
          </div>
        )}

        {/* On phones everything below the picture sits on one clear glass sheet. */}
        <div className="max-lg:-mx-1.5 max-lg:rounded-[28px] max-lg:px-4 max-lg:pt-4 max-lg:pb-6 max-lg:glass-clear">
          <NextUp trip={trip} now={now} onOpenDay={openDay} />
          <div id={TABS_ANCHOR} ref={setTabsTop} aria-hidden />
          {asked && <ScrollToTabsOnce />}
          {/* Tall enough for the tabs to reach the top of the screen, however short the tab is. */}
          <div className="max-lg:min-h-[calc(100svh-2rem)]">
            <nav
              className={`sticky top-0 z-10 mb-4 py-2 max-lg:-mx-4 max-lg:rounded-b-[20px] max-lg:px-2 max-lg:transition-colors lg:top-4 ${
                stuck ? "max-lg:bg-white/95 max-lg:shadow-[0_8px_24px_rgba(22,90,100,0.12)]" : ""
              }`}
            >
              {/* Tabs size to their labels; on very narrow phones the bar scrolls sideways. */}
              <div className="flex items-center gap-0.5 overflow-x-auto text-xs font-medium [scrollbar-width:none] lg:w-fit lg:rounded-[20px] lg:p-1.5 lg:text-sm lg:glass-nav">
                {/* Slides in once the bar is stuck to the top and the header's back button is gone. */}
                <Link
                  href="/"
                  aria-label="Về danh sách chuyến đi"
                  aria-hidden={!stuck}
                  tabIndex={stuck ? undefined : -1}
                  className={`flex min-h-11 shrink-0 items-center justify-center overflow-hidden rounded-[15px] text-fg transition-all duration-200 lg:hidden ${
                    stuck ? "w-9 opacity-100" : "pointer-events-none w-0 opacity-0"
                  }`}
                >
                  <ChevronLeft />
                </Link>
                {(
                  [
                    ["plan", "Lịch trình"],
                    ["money", "Chi phí"],
                    ["photos", "Ảnh"],
                    ["tasks", `Việc (${tasksLeft})`],
                    ["packing", `Đồ (${packLeft})`],
                    ["info", "Chuyến đi"],
                  ] as [Tab, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectTab(key)}
                    aria-pressed={tab === key}
                    className={`flex-auto shrink-0 rounded-[15px] px-1 py-2.5 whitespace-nowrap transition-colors max-lg:min-h-11 max-lg:px-1.5 lg:px-5 ${
                      tab === key
                        ? "bg-brand font-semibold text-on-brand max-lg:bg-place"
                        : "text-muted lg:hover:text-accent"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </nav>

            {(tab === "tasks" || tab === "plan" || tab === "money") && <ViewOnlyBar trip={trip} />}
            {tab === "tasks" && <TasksTab trip={trip} />}
            {tab === "plan" && <ItineraryTab key={jump?.count ?? 0} trip={trip} initialDay={jump?.day} />}
            {tab === "money" && <ExpensesTab trip={trip} />}
            {tab === "photos" && <PhotosTab trip={trip} />}
            {tab === "packing" && <PackingTab trip={trip} />}
            {tab === "info" && <InfoTab trip={trip} onEdit={() => setEditing(true)} />}
          </div>
        </div>
      </main>
    </DesktopShell>
  );
}

/** For ?tab=… links: starts at the tabs instead of the picture (the desktop banner is short, so it stays). */
function ScrollToTabsOnce() {
  useEffect(() => {
    if (!isDesktop()) scrollToTabs("instant");
  }, []);
  return null;
}

/* ---------- Phone header ---------- */

const glassCircleClass = "flex size-11 shrink-0 items-center justify-center rounded-full text-fg glass-clear";

/** The trip's name straight on the open sky; the picture below it stays free down to the sheet. */
function PhoneHeader({
  trip,
  now,
  days,
  compact,
  onEdit,
}: {
  trip: Trip;
  now: number;
  days: number;
  /** While editing, the form follows straight after the name. */
  compact: boolean;
  onEdit: () => void;
}) {
  const owner = trip.role === "owner";
  return (
    <header className={`flex flex-col gap-5 pt-2 lg:hidden ${compact ? "mb-5" : "min-h-[calc(79svh-1rem)]"}`}>
      <div className="flex items-center gap-2.5">
        <Link href="/" aria-label="Về danh sách chuyến đi" className={`${glassCircleClass} mr-auto`}>
          <ChevronLeft />
        </Link>
        {owner && (
          <button type="button" onClick={onEdit} aria-label="Sửa chuyến đi" className={glassCircleClass}>
            <PencilIcon />
          </button>
        )}
        {trip.destination && (
          <a
            href={placeUrl(trip.destination)}
            target="_blank"
            rel="noreferrer"
            aria-label={`Xem ${trip.destination} trên bản đồ`}
            className={glassCircleClass}
          >
            <MapIcon />
          </a>
        )}
      </div>
      <div className="flex flex-col items-start gap-1 px-1">
        {now > 0 && <PlaceTag>{tripStatus(trip, now)}</PlaceTag>}
        <h1 className="mt-1 line-clamp-2 text-[30px] leading-[1.15] font-extrabold tracking-[-0.025em]">{trip.name}</h1>
        <p className="text-sm font-medium">
          {trip.destination && `${trip.destination} · `}
          {formatShortRange(trip.startDate, trip.endDate)} · {days} ngày
          {trip.members.length > 1 && ` · ${trip.members.length} người`}
        </p>
        <p className="serif text-[19px] leading-snug">{DESTINATION_STORY[destinationType(trip)]}</p>
      </div>
    </header>
  );
}

/** What comes next, first thing on the glass sheet. A tap opens that day's plan. Phones only. */
function NextUp({ trip, now, onOpenDay }: { trip: Trip; now: number; onOpenDay: (day: string) => void }) {
  // Keeps its height until the time is known, so the sheet doesn't jump.
  if (!now) return <div className="h-14 lg:hidden" aria-hidden />;
  const next = nextEntry(trip, now);
  const today = toLocal(new Date(now)).slice(0, 10);
  const over = trip.endDate < today;
  const day = next?.start.slice(0, 10) ?? (trip.startDate > today ? trip.startDate : today);

  const label = next
    ? day === today
      ? `Tiếp theo · ${next.start.slice(11, 16)}`
      : `Sắp tới · ${formatDateTime(next.start)}`
    : over
      ? "Xong chuyến"
      : "Phía trước còn trống";
  const title = next?.title ?? (over ? "Thêm một hành trình vào cuốn sổ." : "Mình đi đâu nhỉ?");
  const text = (
    <span className="min-w-0 flex-1">
      <span className="block text-xs font-semibold text-muted">{label}</span>
      <span className={`line-clamp-2 leading-snug ${next ? "text-[17px] font-bold" : "serif text-[19px]"}`}>{title}</span>
    </span>
  );

  if (over) return <div className="flex min-h-14 items-center lg:hidden">{text}</div>;
  return (
    <button
      type="button"
      onClick={() => onOpenDay(day)}
      className="flex min-h-14 w-full items-center gap-3 text-left lg:hidden"
    >
      {text}
      <ChevronRight />
    </button>
  );
}

/* ---------- Tasks ---------- */

function TaskRow({ trip, task, now }: { trip: Trip; task: Task; now: number }) {
  const [open, setOpen] = useState(false);
  const overdue = !task.done && !!task.dueAt && now > 0 && parseLocal(task.dueAt).getTime() < now;
  const canEdit = trip.role !== "member";
  const mine = trip.members.some((m) => m.isMe && m.id === task.assigneeId);
  const toggle = () => setTaskDone(trip.id, task.id, !task.done);
  const remove = () => removeTask(trip.id, task.id);

  return (
    <li className="max-lg:border-b max-lg:border-line max-lg:py-3.5 max-lg:last:border-b-0 lg:rounded-[20px] lg:p-3.5 lg:card">
      <div className="flex gap-3">
        <Check checked={task.done} onChange={toggle} label={task.text} disabled={!canEdit && !mine} />
        <div className="min-w-0 flex-1">
          <p className={task.done ? "text-muted line-through" : "font-medium"}>{task.text}</p>
          {task.dueAt && (
            <p className={`text-xs ${overdue ? "font-semibold text-danger" : "text-muted"}`}>
              {formatDateTime(task.dueAt)}
              {!task.done && now > 0 && ` · ${formatRelative(task.dueAt, now)}`}
            </p>
          )}
          <TaskAssignee trip={trip} task={task} now={now} />
          {task.details && task.details.length > 0 && (
            <button type="button" onClick={() => setOpen(!open)} className="-mb-2 inline-flex min-h-11 items-center text-[13px] font-medium text-accent">
              {open ? "Ẩn lưu ý" : `Xem ${task.details.length} lưu ý`}
            </button>
          )}
          {open && task.details && (
            <ul className="mt-2 list-disc space-y-1 rounded-xl bg-warn-soft py-2.5 pr-3 pl-7 text-sm">
              {task.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
        {canEdit && !task.transportId && (
          <button type="button" onClick={remove} aria-label="Xoá việc" className="-mt-2.5 -mr-2 flex size-11 shrink-0 items-center justify-center self-start text-xl text-muted">
            ×
          </button>
        )}
      </div>
    </li>
  );
}

function TasksTab({ trip }: { trip: Trip }) {
  const now = useNow();
  const [text, setText] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [assigneeId, setAssigneeId] = useState<string>();

  const sorted = [...trip.tasks].sort((a, b) =>
    (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999"),
  );
  const todo = sorted.filter((t) => !t.done);
  const done = sorted.filter((t) => t.done);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    addTask(trip.id, { text: text.trim(), dueAt: dueAt || undefined, assigneeId });
    setText("");
    setDueAt("");
    setAssigneeId(undefined);
  };

  return (
    // Desktop: the list on the left, the add form beside it.
    <div className={`flex flex-col gap-5 ${trip.role !== "member" ? twoColumnClass : ""}`}>
      <Progress done={done.length} total={trip.tasks.length} />
      {todo.length === 0 ? (
        <p className="rounded-2xl bg-accent-soft p-4 text-center text-sm text-accent">
          Đã xong hết việc cần làm.
        </p>
      ) : (
        <ul className="lg:space-y-2">
          {todo.map((t) => (
            <TaskRow key={t.id} trip={trip} task={t} now={now} />
          ))}
        </ul>
      )}

      {trip.role !== "member" && (
        <form onSubmit={add} className={`space-y-3 rounded-2xl border border-dashed border-line bg-card p-4 ${sideColumnClass}`}>
          <Field label="Thêm việc cần làm">
            <input className={inputClass} value={text} onChange={(e) => setText(e.target.value)} placeholder="Đổi tiền, mua SIM…" />
          </Field>
          <Field label="Nhắc lúc (không bắt buộc)">
            <input type="datetime-local" className={inputClass} value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
          </Field>
          {trip.members.length > 1 && (
            <Field label="Người phụ trách (không bắt buộc)">
              <AssigneeSelect members={trip.members} value={assigneeId} onChange={setAssigneeId} className={inputClass} />
            </Field>
          )}
          <button type="submit" className="btn-brand flex h-12 w-full items-center justify-center rounded-[14px] text-[15px] font-semibold">
            Thêm
          </button>
        </form>
      )}

      {done.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-muted">Đã xong ({done.length})</h2>
          <ul className="lg:space-y-2">
            {done.map((t) => (
              <TaskRow key={t.id} trip={trip} task={t} now={now} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ---------- Packing ---------- */

function PackingTab({ trip }: { trip: Trip }) {
  const [text, setText] = useState("");
  const [category, setCategory] = useState<PackingCategory>("other");
  const [shared, setShared] = useState(false);
  const sharingReady = useSharing().ready;
  // Someone travelling alone has just the one list.
  const twoLists = sharingReady && (trip.travelType !== "solo" || trip.packing.some((p) => p.shared));
  const showShared = twoLists && shared;
  const list = trip.packing.filter((p) => !!p.shared === showShared);
  const doneCount = list.filter((p) => p.done).length;

  const [closed, setClosed] = useState<PackingCategory[]>([]);
  const [picked, setPicked] = useState<PackingCategory | null>(null);
  const groups = CATEGORY_ORDER.map((cat) => {
    const items = list.filter((p) => p.category === cat);
    return { cat, items, done: items.filter((i) => i.done).length };
  }).filter((g) => g.items.length > 0);
  // Back to the whole list when the picked group has no items (left).
  const only = groups.some((g) => g.cat === picked) ? picked : null;
  const open = (cat: PackingCategory) => setClosed((c) => c.filter((x) => x !== cat));
  const pick = (cat: PackingCategory) => {
    setPicked(cat);
    setCategory(cat);
    open(cat);
  };

  const toggle = (item: PackingItem) => setPackingDone(trip.id, item.id, !item.done);
  const remove = (itemId: string) => removePackingItem(trip.id, itemId);
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    addPackingItem(trip.id, { text: text.trim(), category, shared: showShared });
    setText("");
    // Keep the new item in sight.
    open(category);
    if (only) setPicked(category);
  };

  return (
    <div className={`flex flex-col gap-5 ${twoColumnClass}`}>
      {twoLists && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <Chip selected={!shared} onClick={() => setShared(false)}>
              Đồ của mình
            </Chip>
            <Chip selected={shared} onClick={() => setShared(true)}>
              Đồ chung ({trip.packing.filter((p) => p.shared).length})
            </Chip>
          </div>
          <p className="text-xs text-muted">
            {shared
              ? "Cả nhóm cùng thấy, thêm và đánh dấu được, ví dụ thuốc, sạc, loa."
              : "Chỉ mình bạn thấy danh sách này."}
          </p>
        </div>
      )}

      {groups.length > 1 && (
        <div
          role="group"
          aria-label="Chọn hạng mục đồ"
          className="-mx-4 -my-1.5 flex gap-2 overflow-x-auto px-4 py-1.5 [scrollbar-width:none] *:shrink-0 lg:mx-0 lg:mt-0 lg:flex-wrap lg:overflow-visible lg:p-0"
        >
          <Chip selected={only === null} onClick={() => setPicked(null)}>
            Tất cả
          </Chip>
          {groups.map((g) => (
            <Chip key={g.cat} selected={only === g.cat} onClick={() => pick(g.cat)}>
              {CATEGORY_LABEL[g.cat]} {g.done}/{g.items.length}
            </Chip>
          ))}
        </div>
      )}

      {list.length > 0 ? (
        <div>
          <p className="mb-1.5 text-sm text-muted">
            Đã chuẩn bị {doneCount}/{list.length} món
          </p>
          <Progress done={doneCount} total={list.length} />
        </div>
      ) : showShared ? (
        <p className="glass rounded-[20px] p-5 text-center text-sm text-muted">Chưa có đồ chung nào.</p>
      ) : (
        <div className="card space-y-3 rounded-[20px] p-4 text-center">
          <p className="text-sm text-muted">Bạn chưa có danh sách đồ cho chuyến này.</p>
          <button type="button" onClick={() => addSuggestedPacking(trip.id)} className={primaryButtonClass}>
            Dùng danh sách gợi ý
          </button>
        </div>
      )}

      {groups.length > 0 && (
        <div className="divide-y divide-line lg:overflow-hidden lg:rounded-[20px] lg:card">
          {groups
            .filter((g) => only === null || g.cat === only)
            .map(({ cat, items, done }) => {
              const isOpen = !closed.includes(cat);
              return (
                <section key={cat}>
                  <h2>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => (isOpen ? setClosed((c) => [...c, cat]) : open(cat))}
                      className="flex min-h-13 w-full items-center gap-3 text-left font-semibold transition-colors lg:px-3.5 hover:bg-brand/5"
                    >
                      <span className="min-w-0 flex-1">{CATEGORY_LABEL[cat]}</span>
                      <span className={`text-sm font-medium ${done === items.length ? "text-accent" : "text-muted"}`}>
                        {done}/{items.length}
                      </span>
                      <span className={`text-muted transition-transform ${isOpen ? "-rotate-90" : "rotate-90"}`} aria-hidden>
                        <ChevronRight />
                      </span>
                    </button>
                  </h2>
                  {isOpen && (
                    <ul className="divide-y divide-line border-t border-line">
                      {items.map((item) => (
                        <li key={item.id} className="flex items-start gap-3 py-3 lg:px-3.5">
                          <Check checked={item.done} onChange={() => toggle(item)} label={item.text} />
                          <span className={`flex-1 ${item.done ? "text-muted line-through" : ""}`}>{item.text}</span>
                          <button type="button" onClick={() => remove(item.id)} aria-label={`Xoá ${item.text}`} className="-my-2.5 -mr-2 flex size-11 shrink-0 items-center justify-center text-xl text-muted">
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
        </div>
      )}

      <div className={`flex flex-col gap-5 ${sideColumnClass}`}>
        <form onSubmit={add} className="space-y-3 rounded-2xl border border-dashed border-line bg-card p-4">
          <Field label={showShared ? "Thêm đồ chung" : "Thêm đồ cần mang"}>
            <input className={inputClass} value={text} onChange={(e) => setText(e.target.value)} placeholder="Máy ảnh, kính bơi…" />
          </Field>
          <Field label="Nhóm">
            <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value as PackingCategory)}>
              {CATEGORY_ORDER.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </Field>
          <button type="submit" className="btn-brand flex h-12 w-full items-center justify-center rounded-[14px] text-[15px] font-semibold">
            Thêm
          </button>
        </form>

        {!showShared && <SavePackingCard trip={trip} items={list} />}
      </div>
    </div>
  );
}


/** Saves this trip's packing list as the user's own list for trips of the same kinds. */
function SavePackingCard({ trip, items }: { trip: Trip; items: PackingItem[] }) {
  const templates = usePackingTemplates();
  const saved = exactTemplate(templates, trip.tags);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const kinds = trip.tags.length ? trip.tags.map((t) => TAG_LABEL[t]).join(" · ") : "không chọn kiểu";

  const run = async (action: () => Promise<string | null>, done: string) => {
    setBusy(true);
    setMessage("");
    const error = await action();
    setBusy(false);
    setMessage(error ?? done);
  };

  return (
    <section className="card flex flex-col gap-3 rounded-[20px] p-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold">Danh sách đồ của riêng bạn</h2>
        <p className="text-sm text-muted">
          {saved
            ? `Đã lưu ${saved.items.length} món cho chuyến ${kinds} (${formatDate(saved.savedAt.slice(0, 10))}). Chuyến mới cùng kiểu sẽ dùng danh sách này.`
            : `Lưu danh sách này để lần sau tạo chuyến ${kinds} (hoặc gần giống), app dùng luôn danh sách của bạn thay cho danh sách gợi ý.`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || templates === null || items.length === 0}
          onClick={() => run(() => savePackingTemplate(trip.tags, items), "Đã lưu danh sách đồ.")}
          className={`${primaryButtonClass} flex-1`}
        >
          {saved ? "Cập nhật danh sách đã lưu" : "Lưu làm danh sách của tôi"}
        </button>
        {saved && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (confirm("Xoá danh sách đồ đã lưu cho kiểu chuyến này?"))
                void run(() => removePackingTemplate(trip.tags), "Đã xoá danh sách đã lưu.");
            }}
            className="h-12 rounded-[14px] px-4 text-[15px] font-semibold text-danger"
          >
            Xoá
          </button>
        )}
      </div>
      {message && (
        <p role="status" className="text-sm text-accent">
          {message}
        </p>
      )}
    </section>
  );
}

/* ---------- Trip info ---------- */

function InfoTab({ trip, onEdit }: { trip: Trip; onEdit: () => void }) {
  const router = useRouter();
  const owner = trip.role === "owner";
  const [adding, setAdding] = useState(false);
  const [editingLeg, setEditingLeg] = useState<string | null>(null);
  const legs = [...trip.transports].sort((a, b) => a.departAt.localeCompare(b.departAt));
  const days = tripDays(trip.startDate, trip.endDate).length;

  return (
    <div className="space-y-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
      <div className="space-y-6">
        <section className="card flex flex-col gap-3 rounded-[20px] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-bold">{trip.name}</h2>
              <p className="text-sm text-muted">
                {trip.destination && `${trip.destination} · `}
                {formatShortRange(trip.startDate, trip.endDate)} · {days} ngày
              </p>
            </div>
            {owner && (
              <button
                type="button"
                onClick={() => {
                  onEdit();
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-[14px] bg-brand/15 px-3.5 text-sm font-semibold text-accent"
              >
                <PencilIcon size={16} />
                Sửa
              </button>
            )}
          </div>
          <p className="text-sm">
            <span className="text-muted">Đi cùng: </span>
            {TRAVEL_TYPE_LABEL[trip.travelType]}
            {trip.tags.length > 0 && (
              <>
                <span className="text-muted"> · Kiểu chuyến: </span>
                {trip.tags.map((t) => TAG_LABEL[t]).join(", ")}
              </>
            )}
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-muted">Di chuyển</h2>
          {legs.length === 0 && <p className="mb-3 text-sm text-muted">Chưa có chặng nào.</p>}
          <ul className="mb-3 space-y-2">
            {legs.map((t) =>
              owner && editingLeg === t.id ? (
                <li key={t.id}>
                  <TransportForm
                    defaultDate={trip.startDate}
                    initial={t}
                    onAdd={(input) => {
                      updateTransport(trip.id, t.id, input);
                      setEditingLeg(null);
                    }}
                    onCancel={() => setEditingLeg(null)}
                  />
                </li>
              ) : (
                <li key={t.id} className="flex items-center justify-between gap-2 rounded-[20px] card py-3 pl-3.5">
                  <span className="min-w-0">
                    <b>{MODE_LABEL[t.mode]}</b> {[t.from, t.to].filter(Boolean).join(" → ")}
                    <span className="block text-sm text-muted">{formatDateTime(t.departAt)}</span>
                  </span>
                  {owner && (
                    <span className="flex shrink-0">
                      <button
                        type="button"
                        className="min-h-11 px-3 text-sm font-semibold text-accent"
                        onClick={() => setEditingLeg(t.id)}
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        className="min-h-11 px-3 text-sm text-danger"
                        onClick={() => {
                          if (confirm("Xoá chặng này và các nhắc việc đi kèm?")) removeTransport(trip.id, t.id);
                        }}
                      >
                        Xoá
                      </button>
                    </span>
                  )}
                </li>
              ),
            )}
          </ul>
          {!owner ? null : adding ? (
            <TransportForm
              defaultDate={trip.startDate}
              onAdd={(t) => {
                addTransport(trip.id, t);
                setAdding(false);
              }}
              onCancel={() => setAdding(false)}
            />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="w-full rounded-2xl border border-dashed border-line py-3 font-medium text-accent"
            >
              + Thêm chặng di chuyển
            </button>
          )}
        </section>

      </div>

      <div className="space-y-6">
        <MembersCard trip={trip} />

        <SharingCard trip={trip} />

        {owner && (
          <button
            type="button"
            className="w-full rounded-2xl border border-danger/40 py-3 font-medium text-danger"
            onClick={() => {
              const others = trip.members.filter((m) => m.hasAccount && !m.isMe).length;
              const warning = others ? ` ${others} người đang dùng chung cũng mất chuyến này.` : "";
              if (confirm(`Xoá chuyến "${trip.name}"?${warning} Không thể hoàn tác.`)) {
                deleteTrip(trip.id);
                router.push("/");
              }
            }}
          >
            Xoá chuyến đi
          </button>
        )}
      </div>
    </div>
  );
}
