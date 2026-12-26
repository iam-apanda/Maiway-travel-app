"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, Tag, inputClass, primaryButtonClass } from "@/components/ui";
import {
  SHARING_NOT_SET_UP,
  answerJoin,
  createInvite,
  leaveTrip,
  removeAccount,
  requestEdit,
  setMemberEdit,
  transferTrip,
  turnOffInvite,
} from "@/lib/sharing";
import { SELF_NAME, useSharing } from "@/lib/store";
import type { Member, Trip } from "@/lib/types";
import { useNow } from "@/lib/useNow";

const smallButton = "min-h-11 shrink-0 rounded-[14px] px-3.5 text-sm font-semibold disabled:opacity-60";
const softButton = `${smallButton} bg-brand/15 text-accent`;
const plainButton = `${smallButton} text-muted`;

const roleOf = (m: Member) => (m.isOwner ? "Chủ chuyến" : m.canEdit ? "Được sửa" : "Chỉ xem");

/** Runs one action at a time and keeps its error message. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (action: () => Promise<string | null>) => {
    setBusy(true);
    setError("");
    const problem = await action();
    setBusy(false);
    setError(problem ?? "");
    return problem === null;
  };
  return { busy, error, run };
}

/** People using this trip with their own account: requests, rights and the invite link. */
export function SharingCard({ trip }: { trip: Trip }) {
  const router = useRouter();
  const sharing = useSharing();
  const { busy, error, run } = useAction();
  const owner = trip.role === "owner";
  const people = trip.members.filter((m) => m.hasAccount);
  const requests = owner ? sharing.requests.filter((r) => r.tripId === trip.id && !r.mine) : [];

  if (!sharing.ready)
    return owner ? <p className="rounded-2xl bg-warn-soft p-4 text-sm text-warn">{SHARING_NOT_SET_UP}</p> : null;

  return (
    <section className="card space-y-4 rounded-[20px] p-4">
      <div>
        <h2 className="font-semibold">Cùng dùng chuyến này</h2>
        <p className="text-sm text-muted">
          {owner
            ? "Người được mời xem được chuyến và thêm ảnh. Chỉ người bạn cho phép mới sửa được lịch trình, chi phí và việc."
            : "Những người đang dùng chuyến này bằng tài khoản của họ."}
        </p>
      </div>

      {requests.map((r) => (
        <div key={r.id} className="space-y-2 rounded-2xl bg-sun-soft p-3.5">
          <p className="text-sm">
            <b>{r.name}</b> xin gia nhập
            <span className="block break-all text-muted">{r.email}</span>
            {r.claimsMember && (
              <span className="block text-muted">Nhận là “{r.name}” đã có trong danh sách. Chỉ duyệt nếu bạn nhận ra email này.</span>
            )}
          </p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => run(() => answerJoin(r.id, true))} className={`${smallButton} btn-brand`}>
              Duyệt
            </button>
            <button type="button" disabled={busy} onClick={() => run(() => answerJoin(r.id, false))} className={plainButton}>
              Từ chối
            </button>
          </div>
        </div>
      ))}

      {people.length > 1 && (
        <ul className="divide-y divide-line">
          {people.map((m) => (
            <li key={m.id} className="space-y-1 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate font-medium">{m.name}</span>
                <Tag tone={m.isOwner ? "aqua" : m.canEdit ? "success" : "neutral"}>{roleOf(m)}</Tag>
              </div>
              {owner && !m.isMe && (
                <>
                  {m.wantsEdit && <p className="text-sm text-warn">{m.name} xin quyền sửa.</p>}
                  <div className="-ml-1 flex flex-wrap gap-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(() => setMemberEdit(m.id, !m.canEdit))}
                      className={m.wantsEdit ? softButton : `${smallButton} text-accent`}
                    >
                      {m.canEdit ? "Thu lại quyền sửa" : "Cho phép sửa"}
                    </button>
                    {m.wantsEdit && (
                      <button type="button" disabled={busy} onClick={() => run(() => setMemberEdit(m.id, false))} className={plainButton}>
                        Từ chối
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            `Trao quyền chủ chuyến cho ${m.name}? Có hiệu lực ngay và chỉ ${m.name} mới trao lại được cho bạn. Bạn vẫn sửa được lịch trình, chi phí và việc. Link mời hiện tại sẽ bị tắt.`,
                          )
                        )
                          void run(() => transferTrip(trip.id, m.id));
                      }}
                      className={`${smallButton} text-accent`}
                    >
                      Trao quyền chủ chuyến
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            `Xoá ${m.name} khỏi chuyến? ${m.name} sẽ không xem được chuyến này nữa và danh sách đồ riêng của họ bị xoá. Các khoản chi và ảnh vẫn được giữ.`,
                          )
                        )
                          void run(() => removeAccount(m.id));
                      }}
                      className={`${smallButton} text-danger`}
                    >
                      Xoá khỏi chuyến
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {owner && people.length > 1 && (
        <p className="text-sm text-muted">Muốn rời chuyến? Hãy trao quyền chủ chuyến cho một người ở trên trước.</p>
      )}
      {owner && <InviteLink trip={trip} />}
      {!owner && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (
              confirm(
                `Rời chuyến "${trip.name}"? Bạn sẽ không xem được chuyến này nữa và danh sách đồ riêng của bạn bị xoá. Các khoản chi và ảnh bạn đã thêm vẫn được giữ. Muốn xoá ảnh của mình, hãy xoá trước khi rời.`,
              )
            )
              void run(() => leaveTrip(trip.id, () => router.push("/")));
          }}
          className="w-full rounded-2xl border border-danger/40 py-3 font-medium text-danger disabled:opacity-60"
        >
          Rời chuyến
        </button>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

function InviteLink({ trip }: { trip: Trip }) {
  const now = useNow();
  const invite = useSharing().invites.find((i) => i.tripId === trip.id);
  const saved = trip.members.find((m) => m.isMe)?.savedName ?? SELF_NAME;
  const needsName = saved === SELF_NAME;
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);
  const { busy, error, run } = useAction();

  const left = invite ? new Date(invite.expiresAt).getTime() - now : 0;
  const create = () => {
    setCopied(false);
    return run(() => createInvite(trip.id, needsName ? name : saved));
  };
  const errorLine = error && (
    <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
      {error}
    </p>
  );

  if (!invite || !now || left <= 0)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
        className="space-y-3"
      >
        {needsName && (
          <Field label="Tên của bạn (mọi người sẽ thấy tên này)">
            <input
              className={inputClass}
              value={name}
              maxLength={40}
              autoComplete="name"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
        )}
        <button type="submit" disabled={busy || (needsName && !name.trim())} className={`${primaryButtonClass} w-full`}>
          {busy ? "Đang tạo…" : "Tạo link mời"}
        </button>
        <p className="text-center text-xs text-muted">Link có hiệu lực 24 giờ. Ai mở link cũng phải chờ bạn duyệt.</p>
        {errorLine}
      </form>
    );

  const url = `${window.location.origin}/join/${invite.token}`;
  const hours = Math.floor(left / 3_600_000);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      prompt("Sao chép link này:", url);
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text: `Mời bạn đi ${trip.destination || trip.name} cùng mình trên Maiway:`, url });
    } catch {
      // Closed the share sheet: nothing to do.
    }
  };

  return (
    <div className="space-y-2.5 rounded-2xl bg-accent-soft p-3.5">
      <p className="text-sm font-semibold">
        Link mời{" "}
        <span className="font-normal text-muted">
          · còn {hours > 0 ? `${hours} giờ` : `${Math.max(1, Math.floor(left / 60_000))} phút`}
        </span>
      </p>
      <p className="truncate rounded-xl bg-card px-3 py-2.5 text-sm text-muted">{url}</p>
      <div className="flex gap-2">
        <button type="button" onClick={copy} className={`${primaryButtonClass} flex-1`}>
          {copied ? "Đã sao chép" : "Sao chép link"}
        </button>
        {"share" in navigator && (
          <button type="button" onClick={share} className={`${softButton} h-12`}>
            Gửi…
          </button>
        )}
      </div>
      <div className="flex flex-wrap justify-between gap-1">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (confirm("Tạo link mới? Link cũ sẽ không dùng được nữa.")) void create();
          }}
          className={plainButton}
        >
          Tạo link mới
        </button>
        <button type="button" disabled={busy} onClick={() => run(() => turnOffInvite(trip.id))} className={`${smallButton} text-danger`}>
          Tắt link
        </button>
      </div>
      {errorLine}
    </div>
  );
}

/** Shown to members without edit rights above the tabs they can only read. */
export function ViewOnlyBar({ trip }: { trip: Trip }) {
  const { busy, error, run } = useAction();
  if (trip.role !== "member") return null;
  const waiting = trip.members.some((m) => m.isMe && m.wantsEdit);
  return (
    <div className="mb-4 space-y-1 rounded-2xl bg-accent-soft p-3.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm">
          {waiting ? "Đã xin quyền sửa, đang chờ chủ chuyến duyệt." : "Bạn đang ở chế độ chỉ xem."}
        </p>
        {!waiting && (
          <button type="button" disabled={busy} onClick={() => run(() => requestEdit(trip.id))} className={`${smallButton} btn-brand`}>
            Xin quyền sửa
          </button>
        )}
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
