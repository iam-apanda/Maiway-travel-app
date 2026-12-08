"use client";

import { useSyncError } from "@/lib/store";

/** Shows when a change could not be saved to Supabase (e.g. lost connection). */
export function SyncBanner() {
  const [message, dismiss] = useSyncError();
  if (!message) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl bg-danger-soft p-3.5 text-sm text-danger shadow-lg"
    >
      <span className="flex-1">{message}</span>
      <button type="button" onClick={dismiss} className="font-semibold">
        Đóng
      </button>
    </div>
  );
}
