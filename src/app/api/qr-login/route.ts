import { cookies } from "next/headers";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

/**
 * Creates a one-time sign-in link for the account signed in on this device,
 * shown as a QR code so a phone can sign in without a new email code.
 */
export async function POST(request: Request) {
  const supabase = createClient(await cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return Response.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const admin = createAdminClient();
  if (!admin)
    return Response.json(
      { error: "Máy chủ chưa có SUPABASE_SECRET_KEY nên chưa tạo được mã QR." },
      { status: 503 },
    );

  // Only creates the token; generateLink does not send an email.
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: user.email,
  });
  if (error || !data.properties?.hashed_token)
    return Response.json({ error: error?.message ?? "Không tạo được mã" }, { status: 500 });

  const url = new URL("/auth/qr", request.url);
  url.searchParams.set("token_hash", data.properties.hashed_token);
  return Response.json({ url: url.toString() }, { headers: { "Cache-Control": "no-store" } });
}
