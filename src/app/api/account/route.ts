import { cookies } from "next/headers";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

const BUCKET = "trip-photos";
const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Permanently deletes the signed-in account with its trips and photos. */
export async function DELETE() {
  const supabase = createClient(await cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Bạn cần đăng nhập lại trước khi xoá tài khoản.", 401);

  const admin = createAdminClient();
  if (!admin) return fail("Máy chủ chưa bật tính năng xoá tài khoản.", 503);

  // Rows go with the account ("on delete cascade"), photo files do not. They go first, so a failure
  // here leaves an account that can try again rather than files nobody owns.
  const { data: trips, error } = await supabase.from("trips").select("id").eq("owner_id", user.id);
  if (error) return fail("Chưa đọc được dữ liệu để xoá. Hãy thử lại.", 500);
  const bucket = supabase.storage.from(BUCKET);
  for (const { id } of trips) {
    for (;;) {
      const { data: files, error: listError } = await bucket.list(id, { limit: 1000 });
      if (listError) return fail("Chưa xoá được ảnh. Hãy thử lại.", 500);
      if (files.length === 0) break;
      const { data: removed, error: removeError } = await bucket.remove(files.map((f) => `${id}/${f.name}`));
      if (removeError || removed.length === 0) return fail("Chưa xoá được ảnh. Hãy thử lại.", 500);
    }
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) return fail("Chưa xoá được tài khoản. Hãy thử lại.", 500);

  // Clears this device's session cookies; the account behind them is already gone.
  await supabase.auth.signOut({ scope: "local" });
  return Response.json({ ok: true });
}
