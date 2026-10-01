import { and, asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { chapterCatalog, chapters, eventChapters, events, roleAssignments, teams, users } from "@/db/schema";
import { publicUserColumns } from "./people";

export async function listCatalog() {
  const db = await getDb();
  return db.select().from(chapterCatalog).orderBy(asc(chapterCatalog.sortOrder), asc(chapterCatalog.name));
}

export async function listBranchChapters(branchId: string) {
  const db = await getDb();
  return db
    .select({
      chapter: chapters,
      catalog: chapterCatalog,
      officerCount: sql<number>`(select count(*)::int from ${roleAssignments} where ${roleAssignments.scopeType} = 'chapter' and ${roleAssignments.scopeId} = ${chapters.id})`,
      // Counts collabs too: every event the chapter organises, alone or with others.
      eventCount: sql<number>`(select count(*)::int from ${eventChapters} ec join ${events} e on e.id = ec.event_id where ec.chapter_id = ${chapters.id} and e.status <> 'cancelled')`,
      teamCount: sql<number>`(select count(*)::int from ${teams} where ${teams.chapterId} = ${chapters.id})`,
    })
    .from(chapters)
    .innerJoin(chapterCatalog, eq(chapterCatalog.id, chapters.catalogId))
    .where(eq(chapters.branchId, branchId))
    .orderBy(asc(chapterCatalog.sortOrder));
}

export async function getChapter(branchId: string, slug: string) {
  const db = await getDb();
  const [row] = await db
    .select({ chapter: chapters, catalog: chapterCatalog })
    .from(chapters)
    .innerJoin(chapterCatalog, eq(chapterCatalog.id, chapters.catalogId))
    .where(and(eq(chapters.branchId, branchId), eq(chapters.slug, slug)))
    .limit(1);
  if (!row) return null;

  const [officers, chapterTeams, chapterEvents] = await Promise.all([
    db
      .select({ role: roleAssignments, user: publicUserColumns })
      .from(roleAssignments)
      .innerJoin(users, eq(users.id, roleAssignments.userId))
      .where(and(eq(roleAssignments.scopeType, "chapter"), eq(roleAssignments.scopeId, row.chapter.id)))
      .orderBy(asc(roleAssignments.createdAt)),
    db.select().from(teams).where(eq(teams.chapterId, row.chapter.id)).orderBy(asc(teams.name)),
    db
      .select({ id: events.id, title: events.title, status: events.status, type: events.type, startsAt: events.startsAt })
      .from(events)
      .innerJoin(eventChapters, eq(eventChapters.eventId, events.id))
      .where(eq(eventChapters.chapterId, row.chapter.id))
      .orderBy(sql`${events.startsAt} desc nulls last`)
      .limit(10),
  ]);
  return { ...row, officers, teams: chapterTeams, events: chapterEvents };
}
