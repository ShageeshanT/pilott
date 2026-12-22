import { NextResponse, type NextFetchEvent, type NextMiddleware, type NextRequest } from "next/server";
import { clerkEnabled } from "@/lib/auth-mode";
import { safeNext } from "@/lib/safe-next";
import { SHARED_LINK_COOKIE, SHARED_LINK_SECONDS } from "@/lib/shared-link-cookie";

const SESSION_COOKIE = "pilott_session";

// /sso-callback is where Google returns; the Clerk session only exists once that page has run.
function isPublic(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname === "/sso-callback" ||
    pathname === "/forgot-password" ||
    pathname.startsWith("/reset-password/") ||
    pathname.startsWith("/api/")
  );
}

/** Keeps a link into a branch for someone who has to make an account first. Sign-in has its own `next`. */
function rememberLink(response: NextResponse, path: string) {
  if (path.startsWith("/b/")) response.cookies.set(SHARED_LINK_COOKIE, path, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SHARED_LINK_SECONDS });
  return response;
}

function toLogin(request: NextRequest) {
  const login = new URL("/login", request.url);
  const next = safeNext(request.nextUrl.pathname + request.nextUrl.search, "");
  if (next) login.searchParams.set("next", next);
  return rememberLink(NextResponse.redirect(login), next);
}

/**
 * Open to everyone: the public pages, and what a form or button sends. Every action checks the
 * session itself and answers in words; sending it to the sign-in page would only show as a fault.
 */
function passes(request: NextRequest) {
  return request.method === "POST" || isPublic(request.nextUrl.pathname);
}

function legacyProxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/login") return rememberLink(NextResponse.next(), safeNext(searchParams.get("next"), ""));
  if (passes(request) || request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  return toLogin(request);
}

let clerkHandler: NextMiddleware | null = null;

async function clerkProxy(request: NextRequest, event: NextFetchEvent) {
  let handler = clerkHandler;
  if (!handler) {
    const { clerkMiddleware } = await import("@clerk/nextjs/server");
    handler = clerkMiddleware(async (auth, req) => {
      if (passes(req)) return;
      const { userId } = await auth();
      if (userId || req.cookies.has(SESSION_COOKIE)) return;
      return toLogin(req);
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
  matcher: ["/((?!_next/static|_next/image|brand|logos|sw\\.js|offline\\.html|manifest\\.webmanifest|favicon\\.ico|icon\\.png|apple-icon\\.png|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|csv)$).*)"],
};
