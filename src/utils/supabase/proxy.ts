import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { joinPath } from "@/lib/joinPath";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Pages anyone may open signed out: the stores read them without an account. */
const PUBLIC_PAGES = ["/privacy", "/terms"];

/** Refreshes the Supabase auth session cookie on each request. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl!, supabaseKey!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Do not remove: this call is what refreshes an expired session token.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Everything except the login and public pages needs a signed-in user.
  const path = request.nextUrl.pathname;
  const isPublic = path.startsWith("/login") || path.startsWith("/auth") || PUBLIC_PAGES.includes(path);
  const redirectTo = (pathname: string, next?: string) => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = "";
    if (next) url.searchParams.set("next", next);
    const redirect = NextResponse.redirect(url);
    // Keep any refreshed session cookies.
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };
  if (!user && !isPublic) return redirectTo("/login", joinPath(path));
  if (user && path === "/login") return redirectTo(joinPath(request.nextUrl.searchParams.get("next")) ?? "/");

  return response;
}
