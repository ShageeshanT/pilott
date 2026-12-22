import { cache } from "react";
import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";
import { events, eventVolunteers, roleAssignments, teams, volunteerFeedback } from "@/db/schema";
import { OPEN_EVENT_STATUSES } from "@/lib/constants";
import { eventTiming } from "@/lib/event-places";
import type { BranchYear } from "@/lib/year";

/** When the work was done: the event's date, or the day the feedback came in for an event without one. */
const workedAt = sql`coalesce(${events.startsAt}, ${volunteerFeedback.submittedAt})`;

function inYear(year: BranchYear | null) {
  return year ? [gte(workedAt, year.from.toISOString()), lt(workedAt, year.to.toISOString())] : [];
}

export type PersonHours = { verified: number; pending: number; events: number };

/** Hours per person in a branch, for one year or (null) for all of them. People with none are not in the map. */
export const hoursByPerson = cache(async (branchId: string, year: BranchYear | null): Promise<Map<string, PersonHours>> => {
  const db = await getDb();
  const rows = await db
    .select({
      userId: volunteerFeedback.userId,
      verified: sql<number>`coalesce(sum(${volunteerFeedback.hours}) filter (where ${volunteerFeedback.status} = 'verified'), 0)::int`,
      pending: sql<number>`coalesce(sum(${volunteerFeedback.hours}) filter (where ${volunteerFeedback.status} = 'submitted'), 0)::int`,
      events: sql<number>`(count(*) filter (where ${volunteerFeedback.status} = 'verified'))::int`,
    })
    .from(volunteerFeedback)
    .innerJoin(events, eq(events.id, volunteerFeedback.eventId))
    .where(and(eq(volunteerFeedback.branchId, branchId), ...inYear(year)))
    .groupBy(volunteerFeedback.userId);
  return new Map(rows.map((r) => [r.userId, { verified: r.verified, pending: r.pending, events: r.events }]));
});

/** One person's verified hours in a branch year. */
export const hoursOf = cache(async (userId: string, branchId: string, year: BranchYear) => {
  const db = await getDb();
  const [row] = await db
    .select({ n: sql<number>`coalesce(sum(${volunteerFeedback.hours}), 0)::int` })
    .from(volunteerFeedback)
    .innerJoin(events, eq(events.id, volunteerFeedback.eventId))
    .where(and(eq(volunteerFeedback.branchId, branchId), eq(volunteerFeedback.userId, userId), eq(volunteerFeedback.status, "verified"), ...inYear(year)));
  return row?.n ?? 0;
});

/**
 * The events each person is on right now (approved and not over), from any seat: the committee, one
 * of the event's teams, or as a volunteer. Pass a person to look at only them.
 */
export async function activeEventsByPerson(branchId: string, userId?: string, tx?: Db) {
  const db = tx ?? (await getDb());
  const ev = { id: events.id, title: events.title, startsAt: events.startsAt, endsAt: events.endsAt };
  const live = [eq(events.branchId, branchId), inArray(events.status, OPEN_EVENT_STATUSES)];
  const [committee, team, volunteers] = await Promise.all([
    db
      .select({ userId: roleAssignments.userId, ...ev })
      .from(roleAssignments)
      .innerJoin(events, eq(events.id, roleAssignments.scopeId))
      .where(and(eq(roleAssignments.scopeType, "event"), ...live, ...(userId ? [eq(roleAssignments.userId, userId)] : []))),
    db
      .select({ userId: roleAssignments.userId, ...ev })
      .from(roleAssignments)
      .innerJoin(teams, eq(teams.id, roleAssignments.scopeId))
      .innerJoin(events, eq(events.id, teams.eventId))
      .where(and(eq(roleAssignments.scopeType, "team"), ...live, ...(userId ? [eq(roleAssignments.userId, userId)] : []))),
    db
      .select({ userId: eventVolunteers.userId, ...ev })
      .from(eventVolunteers)
      .innerJoin(events, eq(events.id, eventVolunteers.eventId))
      .where(and(eq(eventVolunteers.status, "registered"), ...live, ...(userId ? [eq(eventVolunteers.userId, userId)] : []))),
  ]);
  const out = new Map<string, Map<string, string>>();
  for (const r of [...committee, ...team, ...volunteers]) {
    // Its day has passed. It should not hold anyone back until somebody marks it as completed.
    if (eventTiming(r) === "passed") continue;
    const mine = out.get(r.userId) ?? new Map<string, string>();
    mine.set(r.id, r.title);
    out.set(r.userId, mine);
  }
  return out;
}

/** Whether a volunteer is already on as many events as the branch allows at once. 0 means there is no limit. */
export async function atEventLimit(userId: string, branch: { id: string; maxActiveEvents: number }, tx?: Db) {
  if (branch.maxActiveEvents <= 0) return false;
  const mine = await activeEventsByPerson(branch.id, userId, tx);
  return (mine.get(userId)?.size ?? 0) >= branch.maxActiveEvents;
}
