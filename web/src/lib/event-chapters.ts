import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db/client";
import { chapters, eventChapters, events, teams } from "@/db/schema";

/** The chapters organising an event, for permission checks (any of their ExComs may run it). */
export async function eventChapterIds(db: Db, eventId: string): Promise<string[]> {
  const rows = await db.select({ chapterId: eventChapters.chapterId }).from(eventChapters).where(eq(eventChapters.eventId, eventId));
  return rows.map((r) => r.chapterId);
}

/** An event row with its organising chapters attached, the shape canManageEvent and canApproveEvent take. */
export async function withChapters<T extends { id: string }>(db: Db, ev: T): Promise<T & { chapterIds: string[] }> {
  return { ...ev, chapterIds: await eventChapterIds(db, ev.id) };
}

/** Same for a team: a team under an event answers to every chapter organising that event. */
export async function withTeamChapters<T extends { eventId: string | null }>(db: Db, team: T): Promise<T & { chapterIds?: string[] }> {
  return team.eventId ? { ...team, chapterIds: await eventChapterIds(db, team.eventId) } : team;
}

/** Keeps only the ids that are chapters of this branch, sorted by name, without repeats. */
export async function branchChapterIds(db: Db, branchId: string, ids: string[]): Promise<string[]> {
  if (!ids.length) return [];
  const rows = await db
    .select({ id: chapters.id })
    .from(chapters)
    .where(and(eq(chapters.branchId, branchId), inArray(chapters.id, ids)))
    .orderBy(chapters.name);
  return rows.map((r) => r.id);
}

/**
 * Replaces an event's organising chapters. The first one also goes on events.chapter_id and on the
 * event's teams, so lists and team permissions that look at a single chapter keep working.
 * Plain helper (not a server action) so it can only be reached through checked actions.
 */
export async function setEventChapters(db: Db, eventId: string, chapterIds: string[]) {
  await db.delete(eventChapters).where(eq(eventChapters.eventId, eventId));
  if (chapterIds.length) await db.insert(eventChapters).values(chapterIds.map((chapterId) => ({ eventId, chapterId })));
  const first = chapterIds[0] ?? null;
  await db.update(events).set({ chapterId: first }).where(eq(events.id, eventId));
  await db.update(teams).set({ chapterId: first }).where(eq(teams.eventId, eventId));
}
