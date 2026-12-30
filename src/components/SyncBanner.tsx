"use client";

import { useSyncError, useSyncState } from "@/lib/store";

/** Says when the app is offline, and when the server refused a change. */
export function SyncBanner() {
  const [message, dismiss] = useSyncError();
  const { offline, pending } = useSyncState();
  if (message)
    return (
      <div
        role="alert"
        className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl bg-danger-soft p-3.5 text-sm text-danger shadow-lg"
      >
        <span className="flex-1">{message}</span>
        <button type="button" onClick={dismiss} className="-my-3 min-h-11 font-semibold">
          Đóng
        </button>
      </div>
    );
  if (!offline) return null;
  // Above the bottom nav, and clear of the round add button on the right.
  return (
    <p
      role="status"
      className="pointer-events-none fixed bottom-[calc(max(1rem,env(safe-area-inset-bottom))+80px)] left-4 z-40 max-w-[calc(100vw-7rem)] rounded-xl bg-fg px-3 py-2 text-[13px] font-medium text-white shadow-lg lg:right-6 lg:bottom-6 lg:left-auto"
    >
      {pending > 0 ? `Đang mất mạng · ${pending} thay đổi sẽ được gửi sau` : "Đang mất mạng · xem bản đã lưu"}
    </p>
  );
}
