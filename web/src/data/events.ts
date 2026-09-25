import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { chapters, events, roleAssignments, tasks, teams, users, type Event, type EventStatus } from "@/db/schema";
import { publicUserColumns, type PublicUser } from "./people";

export type EventListRow = {
  event: Event;
  lead: PublicUser | null;
  chapterName: string | null;
  chapterSlug: string | null;
  taskTotal: number;
  taskDone: number;
  ocSize: number;
};

export async function listEvents(
  branchId: string,
  filter: { status?: EventStatus | "open" | "all" | null; chapterId?: string | null } = {},
): Promise<EventListRow[]> {
  const db = await getDb();
  const conds = [eq(events.branchId, branchId)];
  if (filter.status === "open") conds.push(inArray(events.status, ["proposed", "approved", "planning", "scheduled"]));
  else if (filter.status && filter.status !== "all") conds.push(eq(events.status, filter.status));
  if (filter.chapterId) conds.push(eq(events.chapterId, filter.chapterId));

  const rows = await db
    .select({
      event: events,
      lead: publicUserColumns,
      chapterName: chapters.name,
      chapterSlug: chapters.slug,
      taskTotal: sql<number>`(select count(*)::int from ${tasks} where ${tasks.eventId} = ${events.id})`,
      taskDone: sql<number>`(select count(*)::int from ${tasks} where ${tasks.eventId} = ${events.id} and ${tasks.status} = 'done')`,
      ocSize: sql<number>`(select count(*)::int from ${roleAssignments} ra join ${teams} t on t.id = ra.scope_id where ra.scope_type = 'team' and t.event_id = ${events.id})`,
    })
    .from(events)
    .leftJoin(users, eq(users.id, events.leadUserId))
    .leftJoin(chapters, eq(chapters.id, events.chapterId))
    .where(and(...conds))
    .orderBy(sql`${events.startsAt} asc nulls last`, desc(events.createdAt));
  return rows;
}

export async function getEvent(branchId: string, eventId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ event: events, lead: publicUserColumns, chapterName: chapters.name, chapterSlug: chapters.slug })
    .from(events)
    .leftJoin(users, eq(users.id, events.leadUserId))
    .leftJoin(chapters, eq(chapters.id, events.chapterId))
    .where(and(eq(events.id, eventId), eq(events.branchId, branchId)))
    .limit(1);
  if (!row) return null;

  const [oc] = await db.select().from(teams).where(eq(teams.eventId, eventId)).limit(1);
  const ocMembers = oc
    ? await db
        .select({ role: roleAssignments.role, assignmentId: roleAssignments.id, user: publicUserColumns })
        .from(roleAssignments)
        .innerJoin(users, eq(users.id, roleAssignments.userId))
        .where(and(eq(roleAssignments.scopeType, "team"), eq(roleAssignments.scopeId, oc.id)))
        .orderBy(asc(users.firstName))
    : [];
  return {
    ...row,
    oc: oc ?? null,
    ocMembers: ocMembers.sort((a, b) => (a.role === "lead" ? -1 : b.role === "lead" ? 1 : 0)),
  };
}

export async function eventOptions(branchId: string) {
  const db = await getDb();
  return db
    .select({ id: events.id, title: events.title, status: events.status })
    .from(events)
    .where(and(eq(events.branchId, branchId), inArray(events.status, ["proposed", "approved", "planning", "scheduled", "completed"])))
    .orderBy(sql`${events.startsAt} asc nulls last`);
}

export async function upcomingEvents(branchId: string, limit = 5) {
  const db = await getDb();
  return db
    .select({ event: events, lead: publicUserColumns, chapterName: chapters.name })
    .from(events)
    .leftJoin(users, eq(users.id, events.leadUserId))
    .leftJoin(chapters, eq(chapters.id, events.chapterId))
    .where(and(eq(events.branchId, branchId), inArray(events.status, ["approved", "planning", "scheduled"])))
    .orderBy(sql`${events.startsAt} asc nulls last`)
    .limit(limit);
}
