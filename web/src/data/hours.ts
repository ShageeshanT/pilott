import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { events, eventVolunteers, roleAssignments, teams, users, volunteerFeedback } from "@/db/schema";
import type { CurrentUser } from "@/lib/auth";
import { canManageEvent } from "@/lib/permissions";
import { chapterIds, chapterNames } from "./events";
import { publicUserColumns, type PublicUser } from "./people";

export type HoursRow = {
  id: string;
  /** Changes whenever the volunteer edits their feedback, so nobody verifies something they have not seen. */
  stamp: string;
  hours: number;
  impactStatement: string;
  skills: string[];
  submittedAt: Date;
  /** What they did on the event. Null when they have been taken off it since. */
  role: string | null;
  person: PublicUser;
  event: { id: string; title: string; startsAt: Date | null; chapterNames: string[] };
};

/** Changes whenever the volunteer edits their feedback. */
export const feedbackStamp = (r: { submittedAt: Date }) => String(r.submittedAt.getTime());

/** Hours other people wrote down on the events this person runs, oldest first. Closed events are final, so they are left out. */
export async function hoursToVerify(branchId: string, user: CurrentUser): Promise<HoursRow[]> {
  const db = await getDb();
  const rows = await db
    .select({
      feedback: {
        id: volunteerFeedback.id,
        hours: volunteerFeedback.hours,
        impactStatement: volunteerFeedback.impactStatement,
        skills: volunteerFeedback.skills,
        submittedAt: volunteerFeedback.submittedAt,
      },
      person: publicUserColumns,
      event: { id: events.id, branchId: events.branchId, chapterId: events.chapterId, leadUserId: events.leadUserId, title: events.title, startsAt: events.startsAt },
      chapterIds,
      chapterNames,
    })
    .from(volunteerFeedback)
    .innerJoin(events, eq(events.id, volunteerFeedback.eventId))
    .innerJoin(users, eq(users.id, volunteerFeedback.userId))
    .where(and(eq(volunteerFeedback.branchId, branchId), eq(volunteerFeedback.status, "submitted"), isNull(events.closedAt)))
    .orderBy(asc(volunteerFeedback.submittedAt), asc(volunteerFeedback.id));
  const mine = rows.filter((r) => r.person.id !== user.id && canManageEvent(user, { ...r.event, chapterIds: r.chapterIds }));
  if (!mine.length) return [];

  const roles = await rolesOnEvents([...new Set(mine.map((r) => r.event.id))], [...new Set(mine.map((r) => r.person.id))]);
  return mine.map(({ feedback, person, event, chapterNames: names }) => ({
    ...feedback,
    stamp: feedbackStamp(feedback),
    role: roles.get(`${event.id} ${person.id}`) ?? null,
    person,
    event: { id: event.id, title: event.title, startsAt: event.startsAt, chapterNames: names },
  }));
}

/** The most senior thing each person does on each event, by "eventId userId": the committee, then a team, then a volunteer's job. */
async function rolesOnEvents(eventIds: string[], userIds: string[]) {
  const db = await getDb();
  const [committee, team, volunteers] = await Promise.all([
    db
      .select({ eventId: roleAssignments.scopeId, userId: roleAssignments.userId, title: roleAssignments.positionTitle })
      .from(roleAssignments)
      .where(and(eq(roleAssignments.scopeType, "event"), inArray(roleAssignments.scopeId, eventIds), inArray(roleAssignments.userId, userIds))),
    db
      .select({ eventId: teams.eventId, userId: roleAssignments.userId, role: roleAssignments.role, team: teams.name })
      .from(roleAssignments)
      .innerJoin(teams, eq(teams.id, roleAssignments.scopeId))
      .where(and(eq(roleAssignments.scopeType, "team"), inArray(teams.eventId, eventIds), inArray(roleAssignments.userId, userIds))),
    db
      .select({ eventId: eventVolunteers.eventId, userId: eventVolunteers.userId, role: eventVolunteers.role })
      .from(eventVolunteers)
      .where(and(eq(eventVolunteers.status, "registered"), inArray(eventVolunteers.eventId, eventIds), inArray(eventVolunteers.userId, userIds))),
  ]);
  const out = new Map<string, string>();
  // Written from the least senior up, so the last one in wins.
  for (const v of volunteers) out.set(`${v.eventId} ${v.userId}`, v.role);
  for (const t of [...team].sort((a, b) => Number(a.role === "lead") - Number(b.role === "lead"))) out.set(`${t.eventId} ${t.userId}`, `${t.role === "lead" ? "Team lead" : "Team member"}, ${t.team}`);
  for (const c of committee) out.set(`${c.eventId} ${c.userId}`, c.title ?? "Committee member");
  return out;
}
