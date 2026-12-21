import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Persist refreshed cookies before Server Components render. Pages and handlers
// still verify identity and authorization independently.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookies) {
        for (const { name, value } of cookies) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookies) response.cookies.set(name, value, options);
        response.headers.set("Cache-Control", "private, no-store");
      },
    },
  });

  if (request.nextUrl.pathname === "/account/password-reset") {
    const code = request.nextUrl.searchParams.get("code");
    if (!code) return response;
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    const target = new URL("/account/password-reset", request.url);
    target.searchParams.set("reset", !error && data.session ? "ready" : "expired");
    const redirect = NextResponse.redirect(target, {
      headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
    });
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  await supabase.auth.getClaims();
  return response;
}

export const config = { matcher: ["/account/:path*", "/blend-iq/go-pro", "/blend-iq/success"] };
