import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, ne } from "drizzle-orm";
import { getDb } from "@/db/client";
import { roleAssignments, sessions, users, type RoleAssignment, type User } from "@/db/schema";
import { clerkEnabled } from "@/lib/auth-mode";
import { userFromClerkSession } from "@/lib/clerk-user";

export const SESSION_COOKIE = "pilott_session";
const SESSION_DAYS = 30;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string) {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(sessions).values({ userId, tokenHash: hashToken(token), expiresAt });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }
  store.delete(SESSION_COOKIE);
}

/** Signs this person out everywhere except here. For a changed password. */
export async function endOtherSessions(userId: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const db = await getDb();
  await db.delete(sessions).where(and(eq(sessions.userId, userId), token ? ne(sessions.tokenHash, hashToken(token)) : undefined));
}

export type CurrentUser = User & { roles: RoleAssignment[] };

/**
 * The account behind the session cookie, including sign-ups that have not typed their email
 * code yet. Only the verify-email flow should need this; everything else uses getCurrentUser.
 * Cached per request. Never sets cookies, so it is safe in Server Components.
 */
export const getSessionUser = cache(async (): Promise<CurrentUser | null> => {
  if (clerkEnabled()) {
    const clerkUser = await userFromClerkSession();
    if (clerkUser) {
      const db = await getDb();
      const roles = await db.select().from(roleAssignments).where(eq(roleAssignments.userId, clerkUser.id));
      return { ...clerkUser, roles };
    }
  }
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const rows = await db
    .select({ user: users, role: roleAssignments })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .leftJoin(roleAssignments, eq(roleAssignments.userId, users.id))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  const row = rows[0];
  if (!row) return null;
  const roles = rows.flatMap((r) => (r.role ? [r.role] : []));
  return { ...row.user, roles };
});

/** The signed-in user. An account still waiting on its email code counts as signed out here. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const user = await getSessionUser();
  return user?.emailVerifiedAt ? user : null;
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");
  return user;
}

export async function requireOwner(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.isOwner) redirect("/");
  return user;
}
