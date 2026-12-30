"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { DesktopShell } from "@/components/DesktopShell";
import { PhoneLoginButton } from "@/components/PhoneLoginButton";
import { circleButtonClass, Field, inputClass } from "@/components/ui";
import { forgetAccount, unsentChanges } from "@/lib/store";
import { LAST_EMAIL, removeValue } from "@/platform/storage";
import { createClient } from "@/utils/supabase/client";

const supabase = createClient();

/** Typed to confirm deleting the account; accents and case do not matter. */
const CONFIRM_WORD = "XOA";
const plain = (text: string) => text.trim().normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();

/** A full page load, so nothing of the old account stays in memory. */
const goToLogin = () => window.location.replace("/login");

const rowClass = "flex min-h-12 w-full items-center justify-between px-4 py-3 text-left font-medium";

export default function SettingsView() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ""));
  }, []);

  const signOut = async () => {
    setBusy(true);
    setError("");
    const waiting = await unsentChanges();
    if (waiting > 0 && !confirm(`Còn ${waiting} thay đổi chưa gửi lên máy chủ. Đăng xuất sẽ mất các thay đổi này. Vẫn đăng xuất?`))
      return setBusy(false);
    // "local": sign out this device only; the default ("global") ends every device's session.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      setBusy(false);
      return setError("Chưa đăng xuất được. Kiểm tra mạng rồi thử lại.");
    }
    await forgetAccount();
    goToLogin();
  };

  return (
    <DesktopShell active="settings">
      <main className="space-y-6 lg:max-w-2xl">
        <header className="flex items-center gap-3 pt-2">
          <Link href="/" aria-label="Về danh sách chuyến đi" className={`${circleButtonClass} lg:hidden`}>
            <ChevronLeft />
          </Link>
          <h1 className="text-lg font-bold lg:text-[28px] lg:font-extrabold">Cài đặt</h1>
        </header>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-muted">Tài khoản</h2>
          <div className="card divide-y divide-line rounded-[20px]">
            {email && <p className="truncate px-4 py-3 text-sm text-muted">{email}</p>}
            <PhoneLoginButton className="min-h-12 w-full px-4 text-left" />
            <button type="button" onClick={signOut} disabled={busy} className={`${rowClass} disabled:opacity-60`}>
              {busy ? "Đang đăng xuất…" : "Đăng xuất"}
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              {error}
            </p>
          )}
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-muted">Về Maiway</h2>
          <div className="card divide-y divide-line rounded-[20px]">
            <Link href="/privacy" className={rowClass}>
              Quyền riêng tư <ChevronRight />
            </Link>
            <Link href="/terms" className={rowClass}>
              Điều khoản sử dụng <ChevronRight />
            </Link>
          </div>
        </section>

        <DeleteAccount />
      </main>
    </DesktopShell>
  );
}

function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const deleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      // An expired session is redirected to /login, so only an explicit "ok" counts as deleted.
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!body.ok) {
        setBusy(false);
        return setError(body.error ?? "Chưa xoá được tài khoản. Hãy thử lại.");
      }
    } catch {
      setBusy(false);
      return setError("Cần có mạng để xoá tài khoản. Kiểm tra kết nối rồi thử lại.");
    }
    removeValue(LAST_EMAIL);
    await forgetAccount();
    goToLogin();
  };

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-2xl border border-danger/40 py-3 font-medium text-danger"
      >
        Xoá tài khoản
      </button>
    );

  return (
    <form onSubmit={deleteAccount} className="card space-y-4 rounded-[20px] p-4">
      <div>
        <h2 className="font-bold text-danger">Xoá tài khoản</h2>
        <p className="mt-1 text-sm">
          Mọi chuyến đi, chi phí và ảnh của bạn, kể cả ảnh bạn thêm vào chuyến của người khác, sẽ bị xoá khỏi máy chủ và máy này. Không thể khôi phục.
        </p>
      </div>
      <Field label={`Gõ ${CONFIRM_WORD} để xác nhận`}>
        <input
          className={inputClass}
          value={word}
          onChange={(e) => setWord(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
        />
      </Field>
      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy || plain(word) !== CONFIRM_WORD}
          className="h-12 flex-1 rounded-[14px] bg-danger text-[15px] font-semibold text-white disabled:opacity-50"
        >
          {busy ? "Đang xoá…" : "Xoá vĩnh viễn"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setOpen(false);
            setWord("");
            setError("");
          }}
          className="h-12 rounded-[14px] border-[1.5px] border-brand-strong px-4 text-[15px] font-semibold text-brand-strong"
        >
          Huỷ
        </button>
      </div>
    </form>
  );
}
