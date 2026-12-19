import { NextResponse, type NextRequest } from "next/server";

const ACCESS_COOKIE = "pf_at";
const REFRESH_COOKIE = "pf_rt";
const API_ORIGIN = process.env.API_ORIGIN ?? "http://127.0.0.1:4000";

/** Routes that need a signed-in player. */
const PROTECTED = ["/matches", "/leaderboard", "/profile"];
/** Routes a signed-in player should be bounced away from. */
const AUTH_ONLY = ["/login", "/signup"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;

  const needsAuth = PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const isAuthPage = AUTH_ONLY.includes(pathname);

  // The access token expires long before the refresh token. Middleware is the
  // one place that can both read the old cookie and write the new one, so the
  // refresh happens here rather than in every page.
  if (!access && refresh && (needsAuth || isAuthPage)) {
    const renewed = await fetch(`${API_ORIGIN}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refreshToken: refresh }),
    }).catch(() => null);

    if (renewed?.ok) {
      const tokens = (await renewed.json()) as {
        accessToken: string;
        refreshToken: string;
      };
      const response = isAuthPage
        ? NextResponse.redirect(new URL("/matches", request.url))
        : NextResponse.next();
      const base = {
        httpOnly: true,
        sameSite: "lax" as const,
        secure: process.env.NODE_ENV === "production",
        path: "/",
      };
      response.cookies.set(ACCESS_COOKIE, tokens.accessToken, { ...base, maxAge: 60 * 15 });
      response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
        ...base,
        maxAge: 60 * 60 * 24 * 30,
      });
      return response;
    }

    // The refresh token is dead too; drop it so we stop retrying every request.
    const response = needsAuth
      ? NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(pathname)}`, request.url))
      : NextResponse.next();
    response.cookies.delete(REFRESH_COOKIE);
    return response;
  }

  if (needsAuth && !access) {
    return NextResponse.redirect(
      new URL(`/login?next=${encodeURIComponent(pathname)}`, request.url),
    );
  }

  if (isAuthPage && access) {
    return NextResponse.redirect(new URL("/matches", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/matches/:path*", "/leaderboard/:path*", "/profile/:path*", "/login", "/signup"],
};
