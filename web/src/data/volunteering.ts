import { cache } from "react";
import { and, asc, count, desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  awards,
  chapters,
  events,
  eventVolunteers,
  roleAssignments,
  serviceLetterMessages,
  serviceLetterRequests,
  teams,
  users,
  volunteerFeedback,
  type Award,
  type Event,
  type FeedbackStatus,
} from "@/db/schema";
import type { CurrentUser } from "@/lib/auth";
import { DONE_EVENT_STATUSES, MAX_ACTIVE_OCS, OPEN_EVENT_STATUSES } from "@/lib/constants";
import { canManageBranch, canManageEvent } from "@/lib/permissions";
import { chapterIds, chapterNames, ocSize } from "./events";
import { publicUserColumns } from "./people";

/**
 * A volunteer's record is not stored in one place. It is read from the seats the person already
 * holds: an event committee seat, a place on one of the event's teams, or a seat taken through
 * the project registry (event_volunteers). One event counts once, under its most senior seat.
 */

const engagementEventColumns = {
  id: events.id,
  branchId: events.branchId,
  title: events.title,
  type: events.type,
  status: events.status,
  startsAt: events.startsAt,
  endsAt: events.endsAt,
  venue: events.venue,
  isOnline: events.isOnline,
};
export type EngagementEvent = Pick<Event, keyof typeof engagementEventColumns>;

/** What a volunteer, and anyone reading their record, may see of a feedback row. The ExCom's rating and leadership poll are left out. */
export const publicFeedbackColumns = {
  id: volunteerFeedback.id,
  eventId: volunteerFeedback.eventId,
  userId: volunteerFeedback.userId,
  status: volunteerFeedback.status,
  impactStatement: volunteerFeedback.impactStatement,
  skills: volunteerFeedback.skills,
  hours: volunteerFeedback.hours,
  submittedAt: volunteerFeedback.submittedAt,
  excomComment: volunteerFeedback.excomComment,
  verifiedAt: volunteerFeedback.verifiedAt,
};
export type PublicFeedback = {
  id: string;
  eventId: string;
  userId: string;
  status: FeedbackStatus;
  impactStatement: string;
  skills: string[];
  hours: number;
  submittedAt: Date;
  excomComment: string | null;
  verifiedAt: Date | null;
};

export type Engagement = {
  event: EngagementEvent;
  chapterNames: string[];
  /** The most senior thing they do on the event: "Chair", "Team lead", "Photographer". */
  role: string;
  /** The event teams they sit on. */
  teams: string[];
  feedback: PublicFeedback | null;
  /** True when they hold a named OC seat (not only an event-team membership). */
  onRegistry: boolean;
  leaveReason: string | null;
};

/** A seat that runs all year rather than for one event: SB ExCom, a chapter ExCom, a standing team. */
export type StandingSeat = { id: string; title: string; where: string; kind: "branch" | "chapter" | "team"; termStart: string | null; termEnd: string | null };

function byStart(dir: 1 | -1) {
  return (a: Engagement, b: Engagement) => {
    const x = a.event.startsAt?.getTime();
    const y = b.event.startsAt?.getTime();
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return (x - y) * dir;
  };
}

/**
 * Everything on one person's volunteering record, for one branch or (branchId omitted) everywhere.
 * Cached per request: the sidebar badge and the page both read it.
 */
export const getVolunteerRecord = cache(async (userId: string, branchId?: string | null) => {
  const db = await getDb();
  const roleConds = [eq(roleAssignments.userId, userId)];
  const seatConds = [eq(eventVolunteers.userId, userId), eq(eventVolunteers.status, "registered")];
  const awardConds = [eq(awards.userId, userId)];
  if (branchId) {
    roleConds.push(eq(roleAssignments.branchId, branchId));
    seatConds.push(eq(eventVolunteers.branchId, branchId));
    awardConds.push(eq(awards.branchId, branchId));
  }
  const [roles, seats, awardRows] = await Promise.all([
    db.select().from(roleAssignments).where(and(...roleConds)).orderBy(asc(roleAssignments.createdAt)),
    db.select({ eventId: eventVolunteers.eventId, role: eventVolunteers.role, leaveReason: eventVolunteers.leaveReason }).from(eventVolunteers).where(and(...seatConds)),
    db.select().from(awards).where(and(...awardConds)).orderBy(desc(awards.periodYear), desc(awards.createdAt)),
  ]);

  const teamIds = roles.filter((r) => r.scopeType === "team" && r.scopeId).map((r) => r.scopeId!);
  const heldChapterIds = roles.filter((r) => r.scopeType === "chapter" && r.scopeId).map((r) => r.scopeId!);
  const [teamRows, chapterRows] = await Promise.all([
    teamIds.length ? db.select({ id: teams.id, name: teams.name, eventId: teams.eventId }).from(teams).where(inArray(teams.id, teamIds)) : [],
    heldChapterIds.length ? db.select({ id: chapters.id, name: chapters.name }).from(chapters).where(inArray(chapters.id, heldChapterIds)) : [],
  ]);
  const teamMap = new Map(teamRows.map((t) => [t.id, t]));
  const chapterMap = new Map(chapterRows.map((c) => [c.id, c]));

  // One entry per event, keeping the most senior seat as the headline role.
  const seatByEvent = new Map<string, { role: string; rank: number; teams: string[]; onRegistry: boolean; leaveReason: string | null }>();
  const put = (eventId: string, role: string, rank: number, extra?: { team?: string; onRegistry?: boolean; leaveReason?: string | null }) => {
    const cur = seatByEvent.get(eventId);
    if (!cur) {
      seatByEvent.set(eventId, { role, rank, teams: extra?.team ? [extra.team] : [], onRegistry: extra?.onRegistry ?? false, leaveReason: extra?.leaveReason ?? null });
      return;
    }
    if (rank > cur.rank) {
      cur.role = role;
      cur.rank = rank;
    }
    if (extra?.team && !cur.teams.includes(extra.team)) cur.teams.push(extra.team);
    if (extra?.onRegistry) {
      cur.onRegistry = true;
      cur.leaveReason = extra.leaveReason ?? cur.leaveReason;
    }
  };
  const standing: StandingSeat[] = [];
  for (const r of roles) {
    if (!r.scopeId) continue;
    const term = { termStart: r.termStart, termEnd: r.termEnd };
    if (r.scopeType === "event") {
      put(r.scopeId, r.positionTitle ?? "Committee member", r.positionTitle === "Chair" ? 5 : 4);
    } else if (r.scopeType === "team") {
      const team = teamMap.get(r.scopeId);
      if (!team) continue;
      if (team.eventId) put(team.eventId, r.role === "lead" ? "Team lead" : "Team member", r.role === "lead" ? 3 : 2, { team: team.name });
      else standing.push({ id: r.id, title: r.role === "lead" ? "Team lead" : "Team member", where: team.name, kind: "team", ...term });
    } else if (r.scopeType === "chapter") {
      standing.push({ id: r.id, title: r.positionTitle ?? "Committee member", where: chapterMap.get(r.scopeId)?.name ?? "Chapter", kind: "chapter", ...term });
    } else if (r.scopeType === "branch" && r.role === "excom") {
      standing.push({ id: r.id, title: r.positionTitle ?? "ExCom member", where: "Student Branch ExCom", kind: "branch", ...term });
    }
  }
  for (const s of seats) put(s.eventId, s.role, 1, { onRegistry: true, leaveReason: s.leaveReason });
  const kindOrder = { branch: 0, chapter: 1, team: 2 };
  standing.sort((a, b) => kindOrder[a.kind] - kindOrder[b.kind]);

  const eventIds = [...seatByEvent.keys()];
  const [eventRows, feedbackRows] = await Promise.all([
    eventIds.length ? db.select({ event: engagementEventColumns, chapterNames }).from(events).where(inArray(events.id, eventIds)) : [],
    eventIds.length
      ? db
          .select(publicFeedbackColumns)
          .from(volunteerFeedback)
          .where(and(eq(volunteerFeedback.userId, userId), inArray(volunteerFeedback.eventId, eventIds)))
      : [],
  ]);
  const feedbackMap = new Map(feedbackRows.map((f) => [f.eventId, f as PublicFeedback]));
  const engagements: Engagement[] = eventRows.map(({ event, chapterNames: names }) => {
    const seat = seatByEvent.get(event.id)!;
    return { event, chapterNames: names, role: seat.role, teams: seat.teams, feedback: feedbackMap.get(event.id) ?? null, onRegistry: seat.onRegistry, leaveReason: seat.leaveReason };
  });

  const active = engagements.filter((e) => OPEN_EVENT_STATUSES.includes(e.event.status)).sort(byStart(1));
  const past = engagements.filter((e) => DONE_EVENT_STATUSES.includes(e.event.status)).sort(byStart(-1));
  const verified = past.filter((e) => e.feedback?.status === "verified");
  const waiting = past.filter((e) => e.feedback?.status === "submitted");

  return {
    standing,
    /** On the OC of an event that is approved and not over yet. */
    active,
    /** Events that are over, most recent first. */
    past,
    /** Past events still waiting for this person's feedback. */
    feedbackDue: past.filter((e) => !e.feedback),
    awards: awardRows as Award[],
    insights: {
      totalHours: verified.reduce((sum, e) => sum + (e.feedback?.hours ?? 0), 0),
      /** Hours written down but not confirmed by the ExCom yet. */
      pendingHours: waiting.reduce((sum, e) => sum + (e.feedback?.hours ?? 0), 0),
      skills: [...new Set(verified.flatMap((e) => e.feedback?.skills ?? []))],
    },
    /** When they first got a role in the branch. */
    joinedAt: roles[0]?.createdAt ?? null,
    slots: { used: active.length, max: MAX_ACTIVE_OCS, full: active.length >= MAX_ACTIVE_OCS },
  };
});

export type VolunteerRecord = Awaited<ReturnType<typeof getVolunteerRecord>>;

/** The seat a person holds on one event, from any source, or null when they are not on it. */
export async function findSeat(eventId: string, userId: string): Promise<{ role: string; source: "committee" | "team" | "registry" } | null> {
  const db = await getDb();
  const [committee] = await db
    .select({ positionTitle: roleAssignments.positionTitle })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.scopeType, "event"), eq(roleAssignments.scopeId, eventId)))
    .limit(1);
  if (committee) return { role: committee.positionTitle ?? "Committee member", source: "committee" };
  const [team] = await db
    .select({ role: roleAssignments.role })
    .from(roleAssignments)
    .innerJoin(teams, eq(teams.id, roleAssignments.scopeId))
    .where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.scopeType, "team"), eq(teams.eventId, eventId)))
    .orderBy(asc(roleAssignments.role))
    .limit(1);
  if (team) return { role: team.role === "lead" ? "Team lead" : "Team member", source: "team" };
  const [seat] = await db
    .select({ role: eventVolunteers.role })
    .from(eventVolunteers)
    .where(and(eq(eventVolunteers.userId, userId), eq(eventVolunteers.eventId, eventId), eq(eventVolunteers.status, "registered")))
    .limit(1);
  return seat ? { role: seat.role, source: "registry" } : null;
}

/** The project registry for one person: their invitations, their own asks, and the events still open to join. */
export async function getRegistry(branchId: string, userId: string) {
  const db = await getDb();
  const [record, mine, open] = await Promise.all([
    getVolunteerRecord(userId, branchId),
    db
      .select({ seat: { id: eventVolunteers.id, role: eventVolunteers.role, status: eventVolunteers.status }, event: engagementEventColumns, chapterNames })
      .from(eventVolunteers)
      .innerJoin(events, eq(events.id, eventVolunteers.eventId))
      .where(
        and(
          eq(eventVolunteers.userId, userId),
          eq(eventVolunteers.branchId, branchId),
          inArray(eventVolunteers.status, ["invited", "requested"]),
          inArray(events.status, OPEN_EVENT_STATUSES),
        ),
      )
      .orderBy(sql`${events.startsAt} asc nulls last`),
    db
      .select({ event: engagementEventColumns, chapterNames, ocSize })
      .from(events)
      .where(and(eq(events.branchId, branchId), inArray(events.status, OPEN_EVENT_STATUSES)))
      .orderBy(sql`${events.startsAt} asc nulls last`),
  ]);
  const taken = new Set([...record.active.map((e) => e.event.id), ...mine.map((m) => m.event.id)]);
  return {
    slots: record.slots,
    registered: record.active,
    invites: mine.filter((m) => m.seat.status === "invited"),
    requests: mine.filter((m) => m.seat.status === "requested"),
    available: open.filter((o) => !taken.has(o.event.id)),
  };
}

const managedEventColumns = {
  id: events.id,
  branchId: events.branchId,
  chapterId: events.chapterId,
  leadUserId: events.leadUserId,
  title: events.title,
  status: events.status,
};

/** Volunteers who asked to join an event this person runs. */
export async function getJoinRequests(branchId: string, user: CurrentUser) {
  const db = await getDb();
  const rows = await db
    .select({
      seat: { id: eventVolunteers.id, role: eventVolunteers.role, note: eventVolunteers.note, createdAt: eventVolunteers.createdAt },
      person: publicUserColumns,
      event: managedEventColumns,
      chapterIds,
    })
    .from(eventVolunteers)
    .innerJoin(events, eq(events.id, eventVolunteers.eventId))
    .innerJoin(users, eq(users.id, eventVolunteers.userId))
    .where(and(eq(eventVolunteers.branchId, branchId), eq(eventVolunteers.status, "requested"), inArray(events.status, OPEN_EVENT_STATUSES)))
    .orderBy(asc(eventVolunteers.createdAt));
  return rows.filter((r) => canManageEvent(user, { ...r.event, chapterIds: r.chapterIds }));
}

/** Registered volunteers who asked to leave an event this person runs. */
export async function getLeaveRequests(branchId: string, user: CurrentUser) {
  const db = await getDb();
  const rows = await db
    .select({
      seat: { id: eventVolunteers.id, role: eventVolunteers.role, leaveReason: eventVolunteers.leaveReason, createdAt: eventVolunteers.updatedAt },
      person: publicUserColumns,
      event: managedEventColumns,
      chapterIds,
    })
    .from(eventVolunteers)
    .innerJoin(events, eq(events.id, eventVolunteers.eventId))
    .innerJoin(users, eq(users.id, eventVolunteers.userId))
    .where(and(eq(eventVolunteers.branchId, branchId), eq(eventVolunteers.status, "registered"), sql`${eventVolunteers.leaveReason} is not null`))
    .orderBy(asc(eventVolunteers.updatedAt));
  return rows.filter((r) => canManageEvent(user, { ...r.event, chapterIds: r.chapterIds }));
}

/** Feedback written by other people on events this person runs, still waiting to be verified. */
export async function getFeedbackToVerify(branchId: string, user: CurrentUser) {
  const db = await getDb();
  const rows = await db
    .select({
      feedback: {
        id: volunteerFeedback.id,
        userId: volunteerFeedback.userId,
        hours: volunteerFeedback.hours,
        impactStatement: volunteerFeedback.impactStatement,
        skills: volunteerFeedback.skills,
        submittedAt: volunteerFeedback.submittedAt,
      },
      person: publicUserColumns,
      event: managedEventColumns,
      chapterIds,
    })
    .from(volunteerFeedback)
    .innerJoin(events, eq(events.id, volunteerFeedback.eventId))
    .innerJoin(users, eq(users.id, volunteerFeedback.userId))
    .where(and(eq(volunteerFeedback.branchId, branchId), eq(volunteerFeedback.status, "submitted")))
    .orderBy(asc(volunteerFeedback.submittedAt));
  return rows.filter((r) => r.feedback.userId !== user.id && canManageEvent(user, { ...r.event, chapterIds: r.chapterIds }));
}

/** Sidebar badges: things waiting on this person. Cached per request, so a badge is right after every action. */
export const volunteerNavCounts = cache(async (branchId: string, user: CurrentUser) => {
  const db = await getDb();
  // The branch account has no personal volunteering record. Skip rebuilding it on every page.
  if (user.isOwner) {
    const [[letters], joins, leaves] = await Promise.all([
      db
        .select({ n: count() })
        .from(serviceLetterRequests)
        .where(
          and(
            eq(serviceLetterRequests.branchId, branchId),
            or(eq(serviceLetterRequests.appealOpen, true), inArray(serviceLetterRequests.status, ["pending", "in_progress"])),
          ),
        ),
      getJoinRequests(branchId, user),
      getLeaveRequests(branchId, user),
    ]);
    const toVerify = await getFeedbackToVerify(branchId, user);
    return { feedbackDue: 0, registry: joins.length + leaves.length, letters: letters?.n ?? 0, toVerify: toVerify.length };
  }
  const canRunEvents = user.roles.some((r) => r.branchId === branchId && (r.role === "excom" || r.role === "owner")) || user.isOwner;
  const [record, [invites], requests, [letters]] = await Promise.all([
    getVolunteerRecord(user.id, branchId),
    db
      .select({ n: count() })
      .from(eventVolunteers)
      .innerJoin(events, eq(events.id, eventVolunteers.eventId))
      .where(and(eq(eventVolunteers.userId, user.id), eq(eventVolunteers.branchId, branchId), eq(eventVolunteers.status, "invited"), inArray(events.status, OPEN_EVENT_STATUSES))),
    canRunEvents ? Promise.all([getJoinRequests(branchId, user), getLeaveRequests(branchId, user)]).then(([j, l]) => [...j, ...l]) : [],
    canManageBranch(user, branchId)
      ? db
          .select({ n: count() })
          .from(serviceLetterRequests)
          .where(
            and(
              eq(serviceLetterRequests.branchId, branchId),
              or(eq(serviceLetterRequests.appealOpen, true), inArray(serviceLetterRequests.status, ["pending", "in_progress"])),
            ),
          )
      : [{ n: 0 }],
  ]);
  const toVerify = await getFeedbackToVerify(branchId, user);
  return { feedbackDue: record.feedbackDue.length, registry: (invites?.n ?? 0) + requests.length, letters: letters?.n ?? 0, toVerify: toVerify.length };
});

/** The registry seats on one event (invited, asked, registered), oldest first. */
export async function getEventVolunteers(eventId: string) {
  const db = await getDb();
  return db
    .select({ seat: eventVolunteers, user: publicUserColumns })
    .from(eventVolunteers)
    .innerJoin(users, eq(users.id, eventVolunteers.userId))
    .where(eq(eventVolunteers.eventId, eventId))
    .orderBy(asc(eventVolunteers.createdAt));
}

/** Every feedback row on an event, including the ExCom's private rating. Only for people who run the event. */
export async function getEventFeedback(eventId: string) {
  const db = await getDb();
  return db
    .select({ feedback: volunteerFeedback, user: publicUserColumns })
    .from(volunteerFeedback)
    .innerJoin(users, eq(users.id, volunteerFeedback.userId))
    .where(eq(volunteerFeedback.eventId, eventId))
    .orderBy(asc(volunteerFeedback.submittedAt));
}

export async function getMyFeedback(eventId: string, userId: string): Promise<PublicFeedback | null> {
  const db = await getDb();
  const [row] = await db
    .select(publicFeedbackColumns)
    .from(volunteerFeedback)
    .where(and(eq(volunteerFeedback.eventId, eventId), eq(volunteerFeedback.userId, userId)))
    .limit(1);
  return (row as PublicFeedback | undefined) ?? null;
}

export async function getServiceLetter(branchId: string, userId: string, year: number) {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(serviceLetterRequests)
    .where(and(eq(serviceLetterRequests.branchId, branchId), eq(serviceLetterRequests.userId, userId), eq(serviceLetterRequests.year, year)))
    .limit(1);
  return row ?? null;
}

/** The ExCom's queue: open requests first, then by when the letter is needed. */
export async function listServiceLetters(branchId: string) {
  const db = await getDb();
  return db
    .select({ request: serviceLetterRequests, user: { ...publicUserColumns, ieeeMemberNumber: users.ieeeMemberNumber } })
    .from(serviceLetterRequests)
    .innerJoin(users, eq(users.id, serviceLetterRequests.userId))
    .where(eq(serviceLetterRequests.branchId, branchId))
    .orderBy(
      sql`case when ${serviceLetterRequests.appealOpen} then 0 when ${serviceLetterRequests.status} in ('pending', 'in_progress') then 1 else 2 end`,
      asc(serviceLetterRequests.neededBy),
    );
}

export async function listLetterMessages(requestId: string) {
  const db = await getDb();
  return db
    .select({
      message: serviceLetterMessages,
      author: publicUserColumns,
    })
    .from(serviceLetterMessages)
    .leftJoin(users, eq(users.id, serviceLetterMessages.authorUserId))
    .where(eq(serviceLetterMessages.requestId, requestId))
    .orderBy(asc(serviceLetterMessages.createdAt));
}

export async function listLetterMessagesForRequests(requestIds: string[]) {
  if (!requestIds.length) return [];
  const db = await getDb();
  return db
    .select({
      message: serviceLetterMessages,
      author: publicUserColumns,
    })
    .from(serviceLetterMessages)
    .leftJoin(users, eq(users.id, serviceLetterMessages.authorUserId))
    .where(inArray(serviceLetterMessages.requestId, requestIds))
    .orderBy(asc(serviceLetterMessages.createdAt));
}

export async function listAwards(branchId: string) {
  const db = await getDb();
  return db
    .select({ award: awards, user: publicUserColumns })
    .from(awards)
    .innerJoin(users, eq(users.id, awards.userId))
    .where(eq(awards.branchId, branchId))
    .orderBy(desc(awards.periodYear), sql`coalesce(${awards.periodMonth}, 13) desc`, desc(awards.createdAt));
}
