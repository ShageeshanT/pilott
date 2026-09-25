import { eq, like } from "drizzle-orm";
import type { Db } from "@/db/client";
import { users } from "@/db/schema";

export const HANDLE_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])?$/;

export function normalizeHandle(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

/** First free handle derived from the person's name ("nethmi-perera", "nethmi-perera-2", …). */
export async function suggestHandle(db: Db, firstName: string, lastName: string, exceptUserId?: string) {
  const base = normalizeHandle(`${firstName} ${lastName}`) || normalizeHandle(firstName) || "member";
  const taken = await db
    .select({ handle: users.handle, id: users.id })
    .from(users)
    .where(like(users.handle, `${base}%`));
  const used = new Set(taken.filter((t) => t.id !== exceptUserId).map((t) => t.handle));
  if (!used.has(base)) return base;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${base}-${i}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export async function handleTaken(db: Db, handle: string, exceptUserId?: string) {
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.handle, handle)).limit(1);
  return !!row && row.id !== exceptUserId;
}
