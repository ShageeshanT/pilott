import { and, eq, isNull, like, lt } from "drizzle-orm";
import type { Db } from "@/db/client";
import { users } from "@/db/schema";
import { normalizeHandle } from "./handle-format";

export { HANDLE_RE, handleProblem, normalizeHandle } from "./handle-format";

// A sign-up that never confirmed its email only holds its username for a day.
const PENDING_HOLD_MS = 24 * 3600_000;

/** First free handle starting from `base` ("nethmi-perera", "nethmi-perera-2", …). A taken "…-2" leads to "…-3", not "…-2-2". */
export async function nextFreeHandle(db: Db, base: string, exceptUserId?: string) {
  const wanted = normalizeHandle(base) || "member";
  const root = wanted.replace(/-\d{1,3}$/, "") || wanted;
  const taken = await db
    .select({ handle: users.handle, id: users.id })
    .from(users)
    .where(like(users.handle, `${root}%`));
  const used = new Set(taken.filter((t) => t.id !== exceptUserId).map((t) => t.handle));
  if (!used.has(wanted)) return wanted;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${root.slice(0, 26)}-${i}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${root.slice(0, 20)}-${Date.now().toString(36)}`;
}

/** First free handle derived from the person's name. */
export async function suggestHandle(db: Db, firstName: string, lastName: string, exceptUserId?: string) {
  return nextFreeHandle(db, normalizeHandle(`${firstName} ${lastName}`) || normalizeHandle(firstName) || "member", exceptUserId);
}

export async function handleTaken(db: Db, handle: string, exceptUserId?: string) {
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.handle, handle)).limit(1);
  return !!row && row.id !== exceptUserId;
}

/** Can a new sign-up take this handle? Unconfirmed sign-ups older than a day don't hold it. */
export async function handleAvailable(db: Db, handle: string) {
  const [row] = await db
    .select({ verified: users.emailVerifiedAt, createdAt: users.createdAt })
    .from(users)
    .where(eq(users.handle, handle))
    .limit(1);
  if (!row) return true;
  return !row.verified && Date.now() - row.createdAt.getTime() > PENDING_HOLD_MS;
}

/** Removes an abandoned, never-confirmed sign-up that still holds this handle. */
export async function releaseStaleHandle(db: Db, handle: string) {
  await db
    .delete(users)
    .where(and(eq(users.handle, handle), isNull(users.emailVerifiedAt), eq(users.isOwner, false), lt(users.createdAt, new Date(Date.now() - PENDING_HOLD_MS))));
}
