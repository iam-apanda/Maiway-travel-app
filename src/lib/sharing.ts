"use client";

/**
 * Invites, join requests and member rights. Every action runs a database
 * function from supabase/007_sharing.sql, which checks who is asking; the
 * trips are then read again. Each action returns an error message or null.
 */
import { createClient } from "@/utils/supabase/client";
import { isTaskNotice } from "./alerts";
import { type Notice, patchSharing, refresh } from "./store";

const supabase = createClient();

export const SHARING_NOT_SET_UP =
  "Chưa bật tính năng mời: chạy supabase/007_sharing.sql trong Supabase › SQL Editor rồi tải lại trang.";

function messageOf(error: { code?: string; message: string }): string {
  // P0001: raised by our own functions, already written for the user.
  if (error.code === "P0001") return error.message;
  if (error.code === "PGRST202") return SHARING_NOT_SET_UP;
  return "Chưa thực hiện được. Kiểm tra mạng rồi thử lại.";
}

async function run(fn: string, args: Record<string, unknown>): Promise<string | null> {
  const { error } = await supabase.rpc(fn, args);
  await refresh();
  return error ? messageOf(error) : null;
}

/* ---------- owner ---------- */

/** Makes a 24-hour link, replacing the current one. `ownerName` is how others will see the owner. */
export const createInvite = (tripId: string, ownerName: string) =>
  run("create_trip_invite", { p_trip: tripId, p_name: ownerName });

export async function turnOffInvite(tripId: string): Promise<string | null> {
  const { error } = await supabase.from("trip_invites").delete().eq("trip_id", tripId);
  if (error) return messageOf(error);
  patchSharing((s) => ({ ...s, invites: s.invites.filter((i) => i.tripId !== tripId) }));
  return null;
}

export const answerJoin = (requestId: string, accept: boolean) =>
  run("answer_join", { p_request: requestId, p_accept: accept });

export const setMemberEdit = (memberId: string, allow: boolean) =>
  run("set_member_edit", { p_member: memberId, p_allow: allow });

export const removeAccount = (memberId: string) => run("remove_trip_account", { p_member: memberId });

/* ---------- everyone else ---------- */

export const requestEdit = (tripId: string) => run("request_edit", { p_trip: tripId });

/** Reminds the member in charge of a task; the server allows one every NUDGE_HOURS per task. */
export const NUDGE_HOURS = 3;
export const nudgeTask = (taskId: string) => run("nudge_task", { p_task: taskId });

export interface InviteInfo {
  status: "open" | "pending" | "member";
  tripId: string;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  inviter: string | null;
  members: { id: string; name: string; taken: boolean }[];
}

/** "gone": the link was replaced, turned off or has expired. */
export async function getInvite(token: string): Promise<InviteInfo | "gone"> {
  const { data, error } = await supabase.rpc("get_trip_invite", { p_token: token });
  if (error) throw new Error(messageOf(error));
  return !data || data.status === "expired" ? "gone" : (data as InviteInfo);
}

export const requestJoin = (token: string, who: { memberId: string } | { name: string }) =>
  run("request_join", {
    p_token: token,
    p_member: "memberId" in who ? who.memberId : null,
    p_name: "name" in who ? who.name : null,
  });

export async function cancelJoin(requestId: string): Promise<string | null> {
  const { error } = await supabase.from("trip_join_requests").delete().eq("id", requestId);
  if (error) return messageOf(error);
  patchSharing((s) => ({ ...s, requests: s.requests.filter((r) => r.id !== requestId) }));
  return null;
}

/** Clears a notice, and with news about your place in a trip also the older news it replaced. */
export async function dismissNotice(noticeId: string) {
  let gone: string[] = [];
  patchSharing((s) => {
    const read = s.notices.find((n) => n.id === noticeId);
    const replaced = (n: Notice) => !!read && !isTaskNotice(read) && !isTaskNotice(n) && n.tripId === read.tripId;
    gone = s.notices.filter((n) => n.id === noticeId || replaced(n)).map((n) => n.id);
    return { ...s, notices: s.notices.filter((n) => !gone.includes(n.id)) };
  });
  await supabase.from("notices").delete().in("id", gone);
}
