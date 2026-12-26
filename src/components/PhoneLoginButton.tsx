"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** How long the QR stays on screen before it must be renewed. */
const SHOW_FOR_S = 5 * 60;

type State =
  | { kind: "closed" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; svg: string; host: string; expiresAt: number };

/** "Đăng nhập trên điện thoại": shows a QR code that signs a phone in to this account once. */
export function PhoneLoginButton({ className = "w-full py-2" }: { className?: string }) {
  const [state, setState] = useState<State>({ kind: "closed" });
  const [now, setNow] = useState(0);

  const open = async () => {
    setState({ kind: "loading" });
    try {
      const res = await fetch("/api/qr-login", { method: "POST" });
      const body = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !body.url) throw new Error(body.error ?? "Không tạo được mã");
      const svg = await QRCode.toString(body.url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
      setNow(Date.now());
      setState({ kind: "ready", svg, host: new URL(body.url).host, expiresAt: Date.now() + SHOW_FOR_S * 1000 });
    } catch (e) {
      setState({ kind: "error", message: e instanceof Error ? e.message : String(e) });
    }
  };
  const close = () => setState({ kind: "closed" });

  useEffect(() => {
    if (state.kind !== "ready") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [state.kind]);

  useEffect(() => {
    if (state.kind === "closed") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state.kind]);

  const left = state.kind === "ready" ? Math.max(0, Math.ceil((state.expiresAt - now) / 1000)) : 0;
  const expired = state.kind === "ready" && left === 0;

  return (
    <>
      <button type="button" onClick={open} className={`text-sm text-muted underline ${className}`}>
        Đăng nhập trên điện thoại
      </button>

      {/* Portal: the desktop sidebar is a glass panel, which would trap a fixed overlay inside it. */}
      {state.kind !== "closed" &&
        createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="qr-title"
            className="w-full max-w-sm rounded-3xl bg-card p-6 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="qr-title" className="text-lg font-bold">
              Đăng nhập trên điện thoại
            </h2>
            <p className="mt-1 text-sm text-muted">
              Mở camera điện thoại, quét mã rồi bấm “Đăng nhập”. Không cần mã email.
            </p>

            <div className="mx-auto mt-5 flex aspect-square w-60 items-center justify-center rounded-2xl bg-white p-3">
              {state.kind === "loading" && <span className="text-sm text-gray-500">Đang tạo mã…</span>}
              {state.kind === "error" && <span className="text-sm text-danger">{state.message}</span>}
              {state.kind === "ready" &&
                (expired ? (
                  <span className="text-sm text-gray-500">Mã đã hết thời gian hiển thị</span>
                ) : (
                  <div
                    className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
                    aria-label="Mã QR đăng nhập"
                    role="img"
                    dangerouslySetInnerHTML={{ __html: state.svg }}
                  />
                ))}
            </div>

            {state.kind === "ready" && !expired && (
              <p className="mt-3 text-xs text-muted">
                Mở {state.host} · dùng được một lần · ẩn sau {Math.floor(left / 60)}:
                {String(left % 60).padStart(2, "0")}
              </p>
            )}
            {state.kind === "ready" && /^(localhost|127\.|\[::1\])/.test(state.host) && (
              <p className="mt-2 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn">
                Đây là bản chạy trên máy tính (localhost) nên điện thoại không mở được. Hãy tạo mã từ
                bản đã deploy.
              </p>
            )}
            <p className="mt-2 text-xs text-muted">Đừng chia sẻ mã này: ai quét được sẽ vào được tài khoản của bạn.</p>

            <div className="mt-5 flex gap-2">
              <button type="button" onClick={close} className="flex-1 rounded-2xl border border-line py-3 text-sm font-semibold">
                Đóng
              </button>
              {(state.kind === "error" || expired) && (
                <button type="button" onClick={open} className="btn-brand h-12 flex-1 rounded-[14px] text-[15px] font-semibold">
                  Tạo mã mới
                </button>
              )}
            </div>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
