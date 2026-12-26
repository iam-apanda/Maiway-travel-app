"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { Chip, Field, inputClass, primaryButtonClass } from "@/components/ui";
import { formatShortRange } from "@/lib/datetime";
import { type InviteInfo, getInvite, requestJoin } from "@/lib/sharing";
import { refresh } from "@/lib/store";

type State = { kind: "loading" } | { kind: "gone" } | { kind: "error"; message: string } | { kind: "ready"; invite: InviteInfo };

const NEW = "new";

/** Opened from an invite link: shows the trip and who is in it, then asks the owner to let this person in. */
export default function JoinView() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [checks, setChecks] = useState(0);
  const [who, setWho] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let stale = false;
    getInvite(token).then(
      (invite) => {
        if (stale) return;
        setState(invite === "gone" ? { kind: "gone" } : { kind: "ready", invite });
        // Just let in: have the trip ready when they open it.
        if (invite !== "gone" && invite.status === "member") void refresh();
      },
      (e: Error) => !stale && setState({ kind: "error", message: e.message }),
    );
    return () => {
      stale = true;
    };
  }, [token, checks]);

  // The owner may have answered while this page was in the background.
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && setChecks((n) => n + 1);
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!who) return setError("Chọn tên của bạn trước.");
    if (who === NEW && !name.trim()) return setError("Nhập tên của bạn.");
    setBusy(true);
    const problem = await requestJoin(token, who === NEW ? { name: name.trim() } : { memberId: who });
    setBusy(false);
    if (problem) setError(problem);
    setChecks((n) => n + 1);
  };

  return (
    <main className="pt-8">
      <div className="mb-6 flex justify-center">
        <Logo size={26} />
      </div>
      {state.kind === "loading" && <p className="text-center text-muted">Đang mở lời mời…</p>}
      {state.kind === "error" && (
        <Notice title="Chưa mở được lời mời" text={state.message}>
          <button type="button" onClick={() => setChecks((n) => n + 1)} className={primaryButtonClass}>
            Thử lại
          </button>
        </Notice>
      )}
      {state.kind === "gone" && (
        <Notice
          title="Link mời không còn dùng được"
          text="Link chỉ có hiệu lực 24 giờ và chủ chuyến có thể tắt sớm hơn. Hãy nhờ họ gửi link mới."
        >
          <Link href="/" className={primaryButtonClass}>
            Về trang chủ
          </Link>
        </Notice>
      )}
      {state.kind === "ready" && (
        <div className="space-y-5">
          <section className="card rounded-3xl p-5 text-center">
            <p className="text-sm text-muted">{state.invite.inviter ?? "Một người bạn"} mời bạn đi cùng</p>
            <h1 className="mt-1 text-2xl font-extrabold">{state.invite.destination || state.invite.name}</h1>
            <p className="mt-1 text-sm text-muted">
              {state.invite.destination && `${state.invite.name} · `}
              {formatShortRange(state.invite.startDate, state.invite.endDate)}
            </p>
            <h2 className="mt-4 text-sm font-medium text-muted">Đang có trong chuyến</h2>
            <ul className="mt-2 flex flex-wrap justify-center gap-2">
              {state.invite.members.map((m) => (
                <li key={m.id} className="rounded-full bg-accent-soft px-3 py-1.5 text-sm text-accent">
                  {m.name}
                </li>
              ))}
            </ul>
          </section>

          {state.invite.status === "member" && (
            <Notice title="Bạn đang ở trong chuyến này" text="Lịch trình, chi phí và ảnh của cả nhóm đã sẵn sàng.">
              <Link href={`/trips/${state.invite.tripId}`} className={primaryButtonClass}>
                Mở chuyến đi
              </Link>
            </Notice>
          )}

          {state.invite.status === "pending" && (
            <Notice
              title="Đang chờ chủ chuyến duyệt"
              text={`Hãy nhắn ${state.invite.inviter ?? "chủ chuyến"} mở Maiway để duyệt. Bạn sẽ thấy chuyến đi ở trang chủ sau khi được duyệt.`}
            >
              <button type="button" onClick={() => setChecks((n) => n + 1)} className={primaryButtonClass}>
                Kiểm tra lại
              </button>
              <Link href="/" className="flex min-h-11 items-center text-sm font-semibold text-accent">
                Về trang chủ
              </Link>
            </Notice>
          )}

          {state.invite.status === "open" && (
            <form onSubmit={join} className="card space-y-4 rounded-3xl p-5">
              <div>
                <h2 className="font-semibold">Bạn là ai trong chuyến này?</h2>
                <p className="mt-0.5 text-sm text-muted">
                  Chọn đúng tên của bạn nếu đã có, để các khoản chia tiền trước đó được tính cho bạn.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {state.invite.members
                  .filter((m) => !m.taken)
                  .map((m) => (
                    <Chip key={m.id} selected={who === m.id} onClick={() => setWho(m.id)}>
                      {m.name}
                    </Chip>
                  ))}
                <Chip selected={who === NEW} onClick={() => setWho(NEW)}>
                  + Tên khác
                </Chip>
              </div>
              {who === NEW && (
                <Field label="Tên của bạn">
                  <input
                    className={inputClass}
                    value={name}
                    maxLength={40}
                    autoComplete="name"
                    onChange={(e) => setName(e.target.value)}
                  />
                </Field>
              )}
              {error && <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>}
              <button type="submit" disabled={busy} className={`${primaryButtonClass} w-full`}>
                {busy ? "Đang gửi…" : "Chấp nhận gia nhập"}
              </button>
              <p className="text-center text-xs text-muted">
                Chủ chuyến sẽ thấy tên và email của bạn để duyệt.
              </p>
            </form>
          )}
        </div>
      )}
    </main>
  );
}

function Notice({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section role="status" className="card flex flex-col items-center gap-3 rounded-3xl p-5 text-center">
      <div>
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{text}</p>
      </div>
      {children}
    </section>
  );
}
