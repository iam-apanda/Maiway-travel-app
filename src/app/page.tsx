"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Progress } from "@/components/ui";
import { formatRange, parseLocal } from "@/lib/datetime";
import { resetStore, useTrips } from "@/lib/store";
import { createClient } from "@/utils/supabase/client";
import { TRAVEL_TYPE_LABEL } from "@/lib/templates";
import type { Trip } from "@/lib/types";
import { useNow } from "@/lib/useNow";

function TripCard({ trip, now }: { trip: Trip; now: number }) {
  const tasksDone = trip.tasks.filter((t) => t.done).length;
  const packDone = trip.packing.filter((p) => p.done).length;
  const overdue = trip.tasks.filter(
    (t) => !t.done && t.dueAt && parseLocal(t.dueAt).getTime() < now,
  ).length;

  return (
    <Link
      href={`/trips/${trip.id}`}
      className="block rounded-2xl border border-line bg-card p-4 active:scale-[0.99]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold">{trip.name}</h3>
          <p className="truncate text-sm text-muted">
            {trip.destination || "Chưa có điểm đến"} · {TRAVEL_TYPE_LABEL[trip.travelType]}
          </p>
        </div>
        {overdue > 0 && (
          <span className="shrink-0 rounded-full bg-danger-soft px-2.5 py-1 text-xs font-semibold text-danger">
            {overdue} quá hạn
          </span>
        )}
      </div>
      <p className="mt-2 text-sm">{formatRange(trip.startDate, trip.endDate)}</p>
      <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-muted">
        <div>
          <div className="mb-1">
            Việc cần làm {tasksDone}/{trip.tasks.length}
          </div>
          <Progress done={tasksDone} total={trip.tasks.length} />
        </div>
        <div>
          <div className="mb-1">
            Đồ mang theo {packDone}/{trip.packing.length}
          </div>
          <Progress done={packDone} total={trip.packing.length} />
        </div>
      </div>
    </Link>
  );
}

const supabase = createClient();

function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await supabase.auth.signOut();
        resetStore();
        router.replace("/login");
        router.refresh();
      }}
      className="mt-10 w-full py-2 text-sm text-muted underline"
    >
      Đăng xuất
    </button>
  );
}

export default function Home() {
  const trips = useTrips();
  const now = useNow();

  const endOf = (t: Trip) => parseLocal(t.endDate).getTime() + 86_400_000;
  const upcoming = (trips ?? [])
    .filter((t) => endOf(t) >= now)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = (trips ?? [])
    .filter((t) => endOf(t) < now)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));

  return (
    <main>
      <header className="mb-6 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted">Lịch trình</p>
          <h1 className="text-2xl font-bold">Chuyến đi của mình</h1>
        </div>
        <Link
          href="/trips/new"
          className="shrink-0 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-accent-fg"
        >
          + Chuyến mới
        </Link>
      </header>

      {trips === null ? (
        <p className="text-muted">Đang tải…</p>
      ) : trips.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center">
          <p className="font-semibold">Chưa có chuyến đi nào</p>
          <p className="mt-1 text-sm text-muted">
            Tạo chuyến đầu tiên, app sẽ tự lập danh sách đồ cần mang và việc cần làm.
          </p>
          <Link
            href="/trips/new"
            className="mt-4 inline-block rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg"
          >
            Tạo chuyến đi
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {upcoming.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
                Sắp tới & đang đi
              </h2>
              {upcoming.map((t) => (
                <TripCard key={t.id} trip={t} now={now} />
              ))}
            </section>
          )}
          {past.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
                Đã đi
              </h2>
              {past.map((t) => (
                <TripCard key={t.id} trip={t} now={now} />
              ))}
            </section>
          )}
        </div>
      )}
      <SignOutButton />
    </main>
  );
}
