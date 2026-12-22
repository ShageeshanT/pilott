import { and, asc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { chapterCatalog, chapters, eventChapters, events, roleAssignments, teams, users } from "@/db/schema";
import { CHAPTER_POSITIONS, OPEN_EVENT_STATUSES } from "@/lib/constants";
import type { BranchYear } from "@/lib/year";
import { heldAt, within } from "./chapter-overview";
import { publicUserColumns } from "./people";

export async function listCatalog() {
  const db = await getDb();
  return db.select().from(chapterCatalog).orderBy(asc(chapterCatalog.sortOrder), asc(chapterCatalog.name));
}

/** Just the names, for the choice of who organises a new event. */
export async function chaptersNamed(ids: string[]) {
  const db = await getDb();
  return db.select({ id: chapters.id, name: chapters.name }).from(chapters).where(inArray(chapters.id, ids)).orderBy(asc(chapters.name));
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

const seatOrder = (title: string | null) => {
  const i = (CHAPTER_POSITIONS as readonly string[]).indexOf(title ?? "");
  return i < 0 ? CHAPTER_POSITIONS.length : i;
};

/** Everyone with a seat on a chapter ExCom in the branch, the Chair first. */
export async function listChapterOfficers(branchId: string) {
  const db = await getDb();
  const rows = await db
    .select({ role: roleAssignments, user: publicUserColumns })
    .from(roleAssignments)
    .innerJoin(users, eq(users.id, roleAssignments.userId))
    .where(and(eq(roleAssignments.scopeType, "chapter"), eq(roleAssignments.branchId, branchId)))
    .orderBy(asc(roleAssignments.createdAt));
  return rows.sort((a, b) => seatOrder(a.role.positionTitle) - seatOrder(b.role.positionTitle));
}

/** A chapter with its ExCom, its teams, and its events: this branch year's, plus any still open from before or after it. */
export async function getChapter(branchId: string, slug: string, year: BranchYear) {
  const db = await getDb();
  const [row] = await db
    .select({ chapter: chapters, catalog: chapterCatalog })
    .from(chapters)
    .innerJoin(chapterCatalog, eq(chapterCatalog.id, chapters.catalogId))
    .where(and(eq(chapters.branchId, branchId), eq(chapters.slug, slug)))
    .limit(1);
  if (!row) return null;

  const [officers, chapterTeams, chapterEvents] = await Promise.all([
    listChapterOfficers(branchId),
    db.select().from(teams).where(eq(teams.chapterId, row.chapter.id)).orderBy(asc(teams.name)),
    db
      .select({
        id: events.id,
        title: events.title,
        status: events.status,
        type: events.type,
        startsAt: events.startsAt,
        attendeeCount: events.attendeeCount,
        guestCount: events.guestCount,
        budgetActual: events.budgetActual,
        reportNotes: events.reportNotes,
        reportSubmittedAt: events.reportSubmittedAt,
        closeout: events.closeout,
      })
      .from(events)
      .innerJoin(eventChapters, eq(eventChapters.eventId, events.id))
      .where(and(eq(eventChapters.chapterId, row.chapter.id), ne(events.status, "cancelled"), or(within(heldAt, year), inArray(events.status, ["proposed", ...OPEN_EVENT_STATUSES]))))
      .orderBy(sql`${heldAt} desc`, asc(events.id)),
  ]);
  return { ...row, officers: officers.filter((o) => o.role.scopeId === row.chapter.id), teams: chapterTeams, events: chapterEvents };
}
