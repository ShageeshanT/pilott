import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "pilott_session";
const PUBLIC_PAGES = new Set(["/", "/login", "/signup"]);

/**
 * Cheap gate: app pages need the session cookie to be present at all; the real check happens
 * in requireUser() on the server. Public pages always render, so a stale cookie (for example
 * after the database was reset) can never lock someone out of the sign-in page.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PAGES.has(pathname)) return NextResponse.next();
  if (!request.cookies.has(SESSION_COOKIE)) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|brand|logos|favicon\\.ico|icon\\.png|apple-icon\\.png|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|csv)$).*)"],
};
