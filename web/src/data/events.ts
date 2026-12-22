import { and, asc, count, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { chapters, eventChapters, events, eventVolunteers, roleAssignments, teams, users, type Event, type EventStatus, type Role, type Team } from "@/db/schema";
import { OPEN_EVENT_STATUSES } from "@/lib/constants";
import { placesOf, type Place } from "@/lib/event-places";
import { isUuid, safeId } from "@/lib/ids";
import { publicUserColumns, type PublicUser } from "./people";

const eventId = sql`${events}.${sql.identifier("id")}`;
const eventFirstChapter = sql`${events}.${sql.identifier("chapter_id")}`;

/**
 * Names of the chapters organising an event, its first chapter first; empty for a branch-wide
 * event. Drivers hand json back either parsed or as text, so both are accepted.
 */
export const chapterNames = sql<string[]>`(select coalesce(json_agg(c.name order by (c.id = ${eventFirstChapter}) desc, c.name), '[]'::json) from ${eventChapters} ec join ${chapters} c on c.id = ec.chapter_id where ec.event_id = ${eventId})`.mapWith(
  (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v) as string[],
);

/** Ids of the chapters organising an event, first chapter first. Used to decide who may approve it. */
export const chapterIds = sql<string[]>`(select coalesce(json_agg(ec.chapter_id order by (ec.chapter_id = ${eventFirstChapter}) desc), '[]'::json) from ${eventChapters} ec where ec.event_id = ${eventId})`.mapWith(
  (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v) as string[],
);

/** Everyone on the event's committee or teams, plus the volunteers who registered through the registry. */
export const ocSize = sql<number>`(select count(*)::int from (select ra.user_id from ${roleAssignments} ra left join ${teams} t on t.id = ra.scope_id and ra.scope_type = 'team' where (ra.scope_type = 'event' and ra.scope_id = ${eventId}) or t.event_id = ${eventId} union select ev.user_id from ${eventVolunteers} ev where ev.event_id = ${eventId} and ev.status = 'registered') oc)`;

export type EventListRow = {
  event: Event;
  lead: PublicUser | null;
  /** One name, several for a collab, none for a branch-wide event. */
  chapterNames: string[];
  chapterIds: string[];
  /** Everyone on the organizing committee, one of the event's teams, or registered as a volunteer. */
  ocSize: number;
};

export type EventView = "upcoming" | "past" | "proposed";

/** A cancelled event is over too, so it is kept with the past ones. */
const VIEW_STATUSES: Record<EventView, EventStatus[]> = {
  upcoming: OPEN_EVENT_STATUSES,
  past: ["completed", "reported", "cancelled"],
  proposed: ["proposed"],
};

const PER_PAGE = 24;

/** One page of a branch's events, and how many the same search finds under each tab. */
export async function listEvents(
  branchId: string,
  filter: { view: EventView; /** A chapter's id, or "none" for branch-wide events. */ chapter?: string | null; q?: string; page?: number },
) {
  const db = await getDb();
  const conds = [eq(events.branchId, branchId)];
  if (filter.chapter === "none") conds.push(sql`not exists (select 1 from ${eventChapters} ec where ec.event_id = ${eventId})`);
  else if (filter.chapter) conds.push(sql`exists (select 1 from ${eventChapters} ec where ec.event_id = ${eventId} and ec.chapter_id = ${safeId(filter.chapter)})`);
  if (filter.q) {
    // Someone searching for "50%" means those characters, not "anything".
    const like = `%${filter.q.replace(/[\\%_]/g, "\\$&")}%`;
    conds.push(or(ilike(events.title, like), ilike(events.venue, like))!);
  }
  const statuses = VIEW_STATUSES[filter.view];

  const readPage = (page: number): Promise<EventListRow[]> =>
    db
      .select({ event: events, lead: publicUserColumns, chapterNames, chapterIds, ocSize })
      .from(events)
      .leftJoin(users, eq(users.id, events.leadUserId))
      .where(and(...conds, inArray(events.status, statuses)))
      .orderBy(filter.view === "past" ? sql`${events.startsAt} desc nulls last` : sql`${events.startsAt} asc nulls last`, desc(events.createdAt), asc(events.id))
      .limit(PER_PAGE)
      .offset(page * PER_PAGE);

  const wanted = Math.max(0, filter.page ?? 0);
  const [first, byStatus] = await Promise.all([
    readPage(wanted),
    db
      .select({ status: events.status, n: count() })
      .from(events)
      .where(and(...conds))
      .groupBy(events.status),
  ]);
  const countOf = (view: EventView) => byStatus.reduce((sum, r) => sum + (VIEW_STATUSES[view].includes(r.status) ? r.n : 0), 0);
  const counts: Record<EventView, number> = { upcoming: countOf("upcoming"), past: countOf("past"), proposed: countOf("proposed") };
  const total = counts[filter.view];
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(wanted, pages - 1);
  // A page number past the end (an old link, or events deleted since) shows the last page.
  const rows = page === wanted ? first : await readPage(page);
  return { rows, total, counts, page, pages };
}

/** The jobs and places of every event that is not over yet, by event id. Events that list no jobs are left out. */
export async function openPlaces(branchId: string): Promise<Map<string, Place[]>> {
  const db = await getDb();
  const ahead = and(eq(events.branchId, branchId), inArray(events.status, ["proposed", ...OPEN_EVENT_STATUSES]));
  const [rows, seats] = await Promise.all([
    db.select({ id: events.id, rolesNeeded: events.rolesNeeded }).from(events).where(ahead),
    db
      .select({ eventId: eventVolunteers.eventId, role: eventVolunteers.role })
      .from(eventVolunteers)
      .innerJoin(events, eq(events.id, eventVolunteers.eventId))
      .where(and(ahead, eq(eventVolunteers.status, "registered"))),
  ]);
  const taken = new Map<string, string[]>();
  for (const s of seats) taken.set(s.eventId, [...(taken.get(s.eventId) ?? []), s.role]);
  return new Map(rows.filter((r) => r.rolesNeeded.length).map((r) => [r.id, placesOf(r.rolesNeeded, taken.get(r.id) ?? [])]));
}

export type Seat = { assignmentId: string; user: PublicUser; positionTitle: string | null };
export type EventTeam = { team: Team; members: { assignmentId: string; user: PublicUser; role: Role }[] };

const SEAT_ORDER = ["Chair", "Vice Chair", "Secretary", "Treasurer"];
function seatRank(title: string | null) {
  const i = title ? SEAT_ORDER.indexOf(title) : -1;
  return i === -1 ? SEAT_ORDER.length : i;
}

/** One event with its organising chapters, its committee (Chair, Vice Chair, …) and its teams with leads and members. */
export async function getEvent(branchId: string, eventId: string) {
  if (!isUuid(eventId)) return null;
  const db = await getDb();
  const [row] = await db
    .select({
      event: events,
      lead: publicUserColumns,
      closedBy: sql<string | null>`(select concat_ws(' ', closer.first_name, closer.last_name) from ${users} closer where closer.id = ${events}.${sql.identifier("closed_by_id")})`,
    })
    .from(events)
    .leftJoin(users, eq(users.id, events.leadUserId))
    .where(and(eq(events.id, eventId), eq(events.branchId, branchId)))
    .limit(1);
  if (!row) return null;

  const [organisers, seats, eventTeams] = await Promise.all([
    db
      .select({ id: chapters.id, name: chapters.name, slug: chapters.slug })
      .from(eventChapters)
      .innerJoin(chapters, eq(chapters.id, eventChapters.chapterId))
      .where(eq(eventChapters.eventId, eventId))
      .orderBy(asc(chapters.name)),
    db
      .select({ assignmentId: roleAssignments.id, positionTitle: roleAssignments.positionTitle, user: publicUserColumns, createdAt: roleAssignments.createdAt })
      .from(roleAssignments)
      .innerJoin(users, eq(users.id, roleAssignments.userId))
      .where(and(eq(roleAssignments.scopeType, "event"), eq(roleAssignments.scopeId, eventId)))
      .orderBy(asc(roleAssignments.createdAt)),
    db.select().from(teams).where(eq(teams.eventId, eventId)).orderBy(asc(teams.createdAt)),
  ]);
  const teamIds = eventTeams.map((t) => t.id);
  const members = teamIds.length
    ? await db
        .select({ teamId: roleAssignments.scopeId, assignmentId: roleAssignments.id, role: roleAssignments.role, user: publicUserColumns })
        .from(roleAssignments)
        .innerJoin(users, eq(users.id, roleAssignments.userId))
        .where(and(eq(roleAssignments.scopeType, "team"), inArray(roleAssignments.scopeId, teamIds)))
        .orderBy(asc(users.firstName))
    : [];
  const byTeam = new Map<string, EventTeam["members"]>();
  for (const m of members) {
    if (!m.teamId) continue;
    const list = byTeam.get(m.teamId) ?? [];
    list.push({ assignmentId: m.assignmentId, user: m.user, role: m.role });
    byTeam.set(m.teamId, list);
  }
  const committee: Seat[] = seats
    .map((s) => ({ assignmentId: s.assignmentId, user: s.user, positionTitle: s.positionTitle }))
    .sort((a, b) => seatRank(a.positionTitle) - seatRank(b.positionTitle));
  const teamsOut: EventTeam[] = eventTeams.map((team) => ({
    team,
    members: (byTeam.get(team.id) ?? []).sort((a, b) => (a.role === "lead" ? -1 : b.role === "lead" ? 1 : 0)),
  }));
  // The event's first chapter leads the list.
  const chapterList = organisers.sort((a, b) => Number(b.id === row.event.chapterId) - Number(a.id === row.event.chapterId));
  return { ...row, chapters: chapterList, committee, teams: teamsOut };
}

export async function eventOptions(branchId: string) {
  const db = await getDb();
  return db
    .select({ id: events.id, title: events.title, status: events.status })
    .from(events)
    .where(and(eq(events.branchId, branchId), inArray(events.status, ["proposed", "approved", "planning", "scheduled", "completed"])))
    .orderBy(sql`${events.startsAt} asc nulls last`);
}

/** The three home lists in one read: proposed, the next few live events, and completed. */
export async function homeEventCards(branchId: string) {
  const db = await getDb();
  const rows = await db
    .select({
      event: events,
      lead: publicUserColumns,
      chapterNames,
      chapterIds,
    })
    .from(events)
    .leftJoin(users, eq(users.id, events.leadUserId))
    .where(and(eq(events.branchId, branchId), inArray(events.status, ["proposed", "approved", "planning", "scheduled", "completed"])))
    .orderBy(sql`${events.startsAt} asc nulls last`, desc(events.createdAt));
  const live = rows.filter((row) => row.event.status === "approved" || row.event.status === "planning" || row.event.status === "scheduled");
  return {
    proposed: rows.filter((row) => row.event.status === "proposed"),
    upcoming: live.slice(0, 4),
    completed: rows.filter((row) => row.event.status === "completed"),
  };
}

export async function upcomingEvents(branchId: string, limit = 5) {
  const db = await getDb();
  return db
    .select({ event: events, lead: publicUserColumns, chapterNames })
    .from(events)
    .leftJoin(users, eq(users.id, events.leadUserId))
    .where(and(eq(events.branchId, branchId), inArray(events.status, ["approved", "planning", "scheduled"])))
    .orderBy(sql`${events.startsAt} asc nulls last`)
    .limit(limit);
}
