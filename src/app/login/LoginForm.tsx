"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/Logo";
import { SeasonBackground } from "@/components/SceneBackground";
import { Field, inputClass } from "@/components/ui";
import { resetStore } from "@/lib/store";
import { LAST_EMAIL, readValue, writeValue } from "@/platform/storage";
import { createClient } from "@/utils/supabase/client";

const supabase = createClient();

const noSubscribe = () => () => {};

/** Last email used to sign in on this browser, so the form can be filled in next time. */
const lastEmail = () => readValue(LAST_EMAIL);

/** Browsers inside chat apps do not share sign-ins with Safari or Chrome. */
const inChatApp = () => /Zalo|FBAN|FBAV|Messenger|Instagram/i.test(navigator.userAgent);

/** `next`: the invite page to return to after signing in. */
export default function LoginForm({ linkError, next }: { linkError: boolean; next?: string }) {
  const router = useRouter();
  // The saved email is read only in the browser (the server renders ""); typing replaces it.
  const savedEmail = useSyncExternalStore(noSubscribe, lastEmail, () => "");
  const [typedEmail, setEmail] = useState<string | null>(null);
  const email = typedEmail ?? savedEmail;
  const chatApp = useSyncExternalStore(noSubscribe, inChatApp, () => false);
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    linkError
      ? "Link đăng nhập không dùng được: link phải mở trên đúng trình duyệt đã bấm gửi mã, và chỉ dùng được một lần. Hãy nhập mã 6 số trong email, hoặc gửi lại mã."
      : "",
  );

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}` },
    });
    setBusy(false);
    if (error) return setError(error.message);
    writeValue(LAST_EMAIL, email.trim());
    setStep("code");
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: "email",
    });
    setBusy(false);
    if (error)
      return setError(
        `Mã không đúng hoặc đã hết hạn. Thử lại hoặc gửi mã mới. (Chi tiết: ${error.message})`,
      );
    resetStore();
    router.replace(next ?? "/");
    router.refresh();
  };

  return (
    <main className="pt-12 [--muted:#35505a]">
      <SeasonBackground />
      <div className="mb-8 text-center">
        <h1 className="flex justify-center">
          <Logo size={34} destination />
          <span className="sr-only">Maiway</span>
        </h1>
        <p className="mt-1 text-sm text-muted">Lên kế hoạch và ghi lại chuyến đi của bạn</p>
      </div>

      {next && (
        <div className="mb-5 space-y-1 rounded-2xl bg-accent-soft p-3.5 text-sm">
          <p className="font-semibold">Bạn được mời vào một chuyến đi</p>
          <p className="text-muted">Nhập email để xem lời mời. Nếu chưa có tài khoản, app sẽ tạo cho bạn ở bước này.</p>
          {chatApp && (
            <p className="text-warn">
              Bạn đang mở trong ứng dụng nhắn tin. Nên bấm ⋯ rồi chọn mở bằng Safari hoặc Chrome để lần sau không phải đăng nhập lại.
            </p>
          )}
        </div>
      )}

      <div className="glass-panel rounded-[28px] p-5">
        {step === "email" ? (
          <form onSubmit={sendCode} className="space-y-4">
            <Field label="Email">
              <input
                type="email"
                required
                autoComplete="email"
                className={inputClass}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@example.com"
              />
            </Field>
            <button
              type="submit"
              disabled={busy}
              className="btn-brand flex h-12 w-full items-center justify-center rounded-[14px] text-[15px] font-semibold disabled:opacity-60"
            >
              {busy ? "Đang gửi…" : "Gửi mã đăng nhập"}
            </button>
            <p className="text-center text-xs text-muted">
              Không cần mật khẩu. Lần đầu dùng email này sẽ tự tạo tài khoản.
            </p>
          </form>
        ) : (
          <form onSubmit={verify} className="space-y-4">
            <p className="rounded-xl bg-accent-soft p-3.5 text-sm">
              Đã gửi email tới <b>{email}</b>. Nhập mã trong email, hoặc bấm vào link trong email
              trên chính thiết bị này.
            </p>
            <Field label="Mã đăng nhập">
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                className={`${inputClass} text-center text-xl tracking-[0.4em]`}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                maxLength={10}
              />
            </Field>
            <button
              type="submit"
              disabled={busy}
              className="btn-brand flex h-12 w-full items-center justify-center rounded-[14px] text-[15px] font-semibold disabled:opacity-60"
            >
              {busy ? "Đang kiểm tra…" : "Đăng nhập"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setCode("");
                setError("");
              }}
              className="w-full py-2 text-sm text-muted"
            >
              Đổi email / gửi lại mã
            </button>
          </form>
        )}

        {error && (
          <p className="mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>
        )}
        <p className="mt-3 text-center text-sm text-muted">
          <Link href="/privacy" className="inline-flex min-h-11 items-center px-2 underline">
            Quyền riêng tư
          </Link>
          <Link href="/terms" className="inline-flex min-h-11 items-center px-2 underline">
            Điều khoản
          </Link>
        </p>
      </div>
    </main>
  );
}
