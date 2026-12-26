"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { resetStore } from "@/lib/store";
import { createClient } from "@/utils/supabase/client";

const supabase = createClient();

/** The token is used only when the button is pressed, so link previews and camera prefetch cannot use it up. */
export default function QrConfirm({ tokenHash }: { tokenHash: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(tokenHash ? "" : "Link không đầy đủ. Hãy quét lại mã QR.");

  const signIn = async () => {
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
    setBusy(false);
    if (error)
      return setError(
        "Mã QR đã hết hạn hoặc đã được dùng. Trên máy tính, bấm “Tạo mã mới” rồi quét lại.",
      );
    resetStore();
    router.replace("/");
    router.refresh();
  };

  return (
    <main className="pt-12 text-center">
      <h1 className="mb-2 flex justify-center">
        <Logo size={34} destination />
        <span className="sr-only">Maiway</span>
      </h1>
      <p className="mb-8 text-sm text-muted">Đăng nhập bằng mã QR từ máy tính</p>

      {tokenHash && (
        <button
          type="button"
          onClick={signIn}
          disabled={busy}
          className="btn-brand flex h-12 w-full items-center justify-center rounded-[14px] text-[15px] font-semibold disabled:opacity-60"
        >
          {busy ? "Đang đăng nhập…" : "Đăng nhập trên thiết bị này"}
        </button>
      )}
      <p className="mt-3 text-xs text-muted">Mã chỉ dùng được một lần.</p>

      {error && (
        <>
          <p className="mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-left text-sm text-danger">
            {error}
          </p>
          <Link href="/login" className="mt-3 inline-block text-sm text-muted underline">
            Đăng nhập bằng email
          </Link>
        </>
      )}
    </main>
  );
}
