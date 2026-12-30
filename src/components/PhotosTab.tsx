"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, CloseIcon, PlusIcon } from "@/components/icons";
import { formatDate, formatLongDate, toLocal } from "@/lib/datetime";
import { tripDays } from "@/lib/itinerary";
import { preparePhoto } from "@/lib/photoFile";
import {
  deletePhoto,
  fullPhotoUrl,
  listPhotos,
  MAX_PHOTOS_PER_TRIP,
  PhotosNotSetUp,
  uploadPhoto,
  type Photo,
} from "@/lib/photos";
import { useSharing } from "@/lib/store";
import type { Trip } from "@/lib/types";
import { useNow } from "@/lib/useNow";

type Load =
  | { kind: "loading" }
  | { kind: "ready"; photos: Photo[] }
  | { kind: "not-set-up" }
  | { kind: "error"; message: string };

interface Upload {
  done: number;
  total: number;
  failed: string[];
}

const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0).replace(".", ",");

/** Photo journal: open from the trip's first day, including after it ends. */
export function PhotosTab({ trip }: { trip: Trip }) {
  const now = useNow();
  const today = now ? toLocal(new Date(now)).slice(0, 10) : "";
  if (!today) return <p className="text-muted">Đang tải…</p>;
  if (today < trip.startDate)
    return (
      <div className="glass rounded-[20px] p-5 text-center">
        <p className="font-semibold">Nhật ký ảnh mở từ {formatLongDate(trip.startDate)}</p>
        <p className="mt-1 text-sm text-muted">
          Trong và sau chuyến đi, bạn thêm ảnh ở đây để lưu lại hành trình.
        </p>
      </div>
    );
  return <Journal trip={trip} />;
}

function Journal({ trip }: { trip: Trip }) {
  const { userId } = useSharing();
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [upload, setUpload] = useState<Upload | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  const refresh = useCallback(() => {
    listPhotos(trip.id).then(
      (photos) => setLoad({ kind: "ready", photos }),
      (e: Error) => setLoad(e instanceof PhotosNotSetUp ? { kind: "not-set-up" } : { kind: "error", message: e.message }),
    );
  }, [trip.id]);
  useEffect(refresh, [refresh]);

  if (load.kind === "loading") return <p className="text-muted">Đang tải ảnh…</p>;
  if (load.kind === "not-set-up")
    return (
      <p className="glass rounded-[20px] p-4 text-sm">
        Nhật ký ảnh chưa được bật trên máy chủ: cần chạy <code>supabase/006_trip_photos.sql</code> trong Supabase.
      </p>
    );
  if (load.kind === "error")
    return <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">Không tải được ảnh: {load.message}</p>;

  const photos = load.photos;
  const left = MAX_PHOTOS_PER_TRIP - photos.length;
  const usedBytes = photos.reduce((sum, p) => sum + p.bytes, 0);

  const addFiles = async (files: File[]) => {
    const chosen = files.slice(0, left);
    const skipped = files.length - chosen.length;
    const state: Upload = { done: 0, total: chosen.length, failed: [] };
    if (skipped > 0) state.failed.push(`${skipped} ảnh không được thêm vì chuyến đi tối đa ${MAX_PHOTOS_PER_TRIP} ảnh`);
    setUpload({ ...state });
    let added = [...photos];
    // One at a time: decoding several large photos at once can crash a phone browser.
    for (const file of chosen) {
      try {
        const photo = await uploadPhoto(trip.id, await preparePhoto(file));
        added = [...added, photo];
        setLoad({ kind: "ready", photos: added });
      } catch (e) {
        if (e instanceof PhotosNotSetUp) {
          setLoad({ kind: "not-set-up" });
          setUpload(null);
          return;
        }
        state.failed.push(`${file.name}: ${(e as Error).message}`);
      }
      state.done++;
      setUpload({ ...state });
    }
    // Back in date order, with every photo's preview link.
    refresh();
    if (state.failed.length === 0) setUpload(null);
  };

  const days = tripDays(trip.startDate, trip.endDate);
  const groups = new Map<string, Photo[]>();
  for (const p of photos) {
    const key = p.takenAt?.slice(0, 10) ?? "";
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const busy = upload !== null && upload.done < upload.total;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 text-sm">
        <p className="text-muted">
          {photos.length}/{MAX_PHOTOS_PER_TRIP} ảnh · {mb(usedBytes)} MB
        </p>
      </div>

      <label
        className={`btn-brand flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-[18px] font-bold lg:w-fit lg:px-8 ${
          busy || left <= 0 ? "pointer-events-none opacity-60" : ""
        }`}
      >
        <PlusIcon size={18} />
        {busy ? `Đang tải ảnh ${upload!.done + 1}/${upload!.total}…` : left <= 0 ? "Đã đủ 300 ảnh" : "Thêm ảnh"}
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={busy || left <= 0}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) void addFiles(files);
          }}
        />
      </label>
      <p className="-mt-2 text-center text-xs text-muted lg:text-left">
        Chụp mới hoặc chọn nhiều ảnh từ thư viện. Ảnh được nén trên máy và bỏ vị trí GPS trước khi tải lên.
      </p>

      {upload && upload.failed.length > 0 && !busy && (
        <div className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          <p className="font-semibold">Có ảnh chưa thêm được:</p>
          <ul className="mt-1 list-disc pl-5">
            {upload.failed.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          <button type="button" onClick={() => setUpload(null)} className="mt-1 min-h-11 font-semibold underline">
            Đã hiểu
          </button>
        </div>
      )}

      {photos.length === 0 ? (
        <p className="glass rounded-[20px] p-5 text-center text-sm text-muted">
          Chưa có ảnh nào. Ảnh sẽ tự xếp theo ngày chụp.
        </p>
      ) : (
        [...groups.entries()].map(([day, list]) => {
          const dayNo = days.indexOf(day) + 1;
          return (
            <section key={day || "unknown"} className="space-y-2">
              <h3 className="text-sm font-semibold">
                {!day ? "Chưa rõ ngày chụp" : dayNo ? `Ngày ${dayNo} · ${formatDate(day)}` : formatDate(day)}
                <span className="font-normal text-muted"> · {list.length} ảnh</span>
              </h3>
              <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-6 lg:gap-2.5 xl:grid-cols-7">
                {list.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setOpen(photos.indexOf(p))}
                      aria-label={`Xem ảnh${p.takenAt ? ` chụp lúc ${p.takenAt.slice(11, 16)}` : ""}`}
                      className="block aspect-square w-full overflow-hidden rounded-xl bg-line"
                    >
                      {p.thumbUrl && (
                        // Signed, expiring Storage links: next/image would cache them under a URL that stops working.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.thumbUrl} alt="" loading="lazy" className="size-full object-cover" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}

      {open !== null && photos[open] && (
        <Viewer
          photos={photos}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
          canDelete={(p) => trip.role === "owner" || p.uploadedBy === userId}
          isMine={(p) => p.uploadedBy === userId}
          onDeleted={(id) => {
            const rest = photos.filter((p) => p.id !== id);
            setLoad({ kind: "ready", photos: rest });
            setOpen(rest.length ? Math.min(open, rest.length - 1) : null);
          }}
        />
      )}
    </div>
  );
}

function Viewer({
  photos,
  index,
  onIndex,
  onClose,
  canDelete,
  isMine,
  onDeleted,
}: {
  photos: Photo[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  /** Your own photos, or any photo for the trip's owner */
  canDelete: (photo: Photo) => boolean;
  isMine: (photo: Photo) => boolean;
  onDeleted: (id: string) => void;
}) {
  const photo = photos[index];
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (urls[photo.id]) return;
    fullPhotoUrl(photo).then(
      (url) => setUrls((u) => ({ ...u, [photo.id]: url })),
      (e: Error) => setError(e.message),
    );
  }, [photo, urls]);

  const prev = index > 0 ? () => onIndex(index - 1) : undefined;
  const next = index < photos.length - 1 ? () => onIndex(index + 1) : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
      if (e.key === "ArrowRight" && index < photos.length - 1) onIndex(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onIndex, index, photos.length]);

  const remove = async () => {
    const notice = isMine(photo) ? "" : " Nếu người thêm ảnh còn trong chuyến, họ sẽ nhận được thông báo.";
    if (!confirm(`Xoá ảnh này? Không khôi phục được.${notice}`)) return;
    setDeleting(true);
    try {
      await deletePhoto(photo);
      onDeleted(photo.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  const src = urls[photo.id] ?? photo.thumbUrl;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh"
      className="fixed inset-0 z-50 flex flex-col bg-black/90 text-white"
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm">
          {photo.takenAt ? `${formatDate(photo.takenAt)} · ${photo.takenAt.slice(11, 16)}` : "Chưa rõ ngày chụp"}
          <span className="text-white/60"> · {index + 1}/{photos.length}</span>
        </p>
        <div className="flex items-center gap-1">
          {canDelete(photo) && (
            <button
              type="button"
              onClick={remove}
              disabled={deleting}
              className="min-h-11 px-3 text-sm font-semibold text-red-300 disabled:opacity-50"
            >
              {deleting ? "Đang xoá…" : "Xoá"}
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Đóng" className="flex size-11 items-center justify-center">
            <CloseIcon size={22} />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            className="max-h-full max-w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        )}
        {error && <p className="absolute bottom-6 rounded-lg bg-black/70 px-3 py-2 text-sm">{error}</p>}
        {prev && (
          <button
            type="button"
            aria-label="Ảnh trước"
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            className="absolute left-2 flex size-11 items-center justify-center rounded-full bg-black/50"
          >
            <ChevronLeft />
          </button>
        )}
        {next && (
          <button
            type="button"
            aria-label="Ảnh sau"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            className="absolute right-2 flex size-11 items-center justify-center rounded-full bg-black/50"
          >
            <ChevronRight size={20} />
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
