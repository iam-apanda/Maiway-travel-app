import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { joinPath } from "@/lib/joinPath";
import { createClient } from "@/utils/supabase/server";

/** Target of the login link in the email: swaps the one-time code for a session. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = joinPath(searchParams.get("next"));

  if (code) {
    const supabase = createClient(await cookies());
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next ?? "/"}`);
  }
  return NextResponse.redirect(`${origin}/login?error=link${next ? `&next=${encodeURIComponent(next)}` : ""}`);
}
