import { NextResponse, type NextFetchEvent, type NextMiddleware, type NextRequest } from "next/server";
import { clerkEnabled } from "@/lib/auth-mode";
import { safeNext } from "@/lib/safe-next";

const SESSION_COOKIE = "pilott_session";

// /sso-callback is where Google returns; the Clerk session only exists once that page has run.
function isPublic(pathname: string) {
  return (
    pathname === "/" ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname === "/sso-callback" ||
    pathname.startsWith("/api/")
  );
}

function legacyProxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isPublic(pathname)) return NextResponse.next();
  if (!request.cookies.has(SESSION_COOKIE)) {
    const login = new URL("/login", request.url);
    const next = safeNext(pathname + request.nextUrl.search, "");
    if (next) login.searchParams.set("next", next);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

let clerkHandler: NextMiddleware | null = null;

async function clerkProxy(request: NextRequest, event: NextFetchEvent) {
  let handler = clerkHandler;
  if (!handler) {
    const { clerkMiddleware } = await import("@clerk/nextjs/server");
    handler = clerkMiddleware(async (auth, req) => {
      const { pathname, search } = req.nextUrl;
      if (isPublic(pathname)) return;
      const { userId } = await auth();
      if (userId || req.cookies.has(SESSION_COOKIE)) return;
      const login = new URL("/login", req.url);
      const next = safeNext(pathname + search, "");
      if (next) login.searchParams.set("next", next);
      return NextResponse.redirect(login);
    });
    clerkHandler = handler;
  }
  return handler(request, event);
}

/**
 * Pages need a session. With Clerk keys set, a Clerk session or the existing password cookie
 * both pass. API routes stay open here so each route can answer on its own.
 */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!clerkEnabled()) return legacyProxy(request);
  return clerkProxy(request, event);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|brand|logos|favicon\\.ico|icon\\.png|apple-icon\\.png|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|csv)$).*)"],
};
