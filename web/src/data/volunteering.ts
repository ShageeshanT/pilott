import { cache } from "react";
import { and, asc, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  awards,
  chapters,
  events,
  eventVolunteers,
  pastPositions,
  roleAssignments,
  serviceLetterRequests,
  teams,
  users,
  volunteerFeedback,
  type Award,
  type Event,
  type FeedbackStatus,
  type ServiceLetterStatus,
} from "@/db/schema";
import type { CurrentUser } from "@/lib/auth";
import { DONE_EVENT_STATUSES, OPEN_EVENT_STATUSES } from "@/lib/constants";
import { isUuid } from "@/lib/ids";
import { canManageBranch, canManageEvent } from "@/lib/permissions";
import { dayKey } from "@/lib/time";
import { chapterIds, chapterNames, ocSize } from "./events";
import { publicUserColumns, userColumnsWithEmail } from "./people";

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
  rolesNeeded: events.rolesNeeded,
  joinBy: events.joinBy,
  estimatedHours: events.estimatedHours,
  albumUrl: events.albumUrl,
  closedAt: events.closedAt,
  createdAt: events.createdAt,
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
};

/** A seat that runs all year rather than for one event: SB ExCom, a chapter ExCom, a standing team. */
export type StandingSeat = {
  id: string;
  title: string;
  where: string;
  kind: "branch" | "chapter" | "team";
  /** The start of the term, or the day they got the seat. The same date a past position keeps. */
  since: string;
  termEnd: string | null;
};

function byStart(dir: 1 | -1) {
  return (a: Engagement, b: Engagement) => {
    const x = a.event.startsAt?.getTime();
    const y = b.event.startsAt?.getTime();
    // Neither has a date: by when they were added, which for older events is when people first wrote of them.
    if (x == null && y == null) return (a.event.createdAt.getTime() - b.event.createdAt.getTime()) * dir;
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
    db.select({ eventId: eventVolunteers.eventId, role: eventVolunteers.role }).from(eventVolunteers).where(and(...seatConds)),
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
  const seatByEvent = new Map<string, { role: string; rank: number; teams: string[] }>();
  const put = (eventId: string, role: string, rank: number, team?: string) => {
    const cur = seatByEvent.get(eventId);
    if (!cur) {
      seatByEvent.set(eventId, { role, rank, teams: team ? [team] : [] });
      return;
    }
    if (rank > cur.rank) {
      cur.role = role;
      cur.rank = rank;
    }
    if (team && !cur.teams.includes(team)) cur.teams.push(team);
  };
  const standing: StandingSeat[] = [];
  for (const r of roles) {
    if (!r.scopeId) continue;
    const term = { since: r.termStart ?? dayKey(r.createdAt), termEnd: r.termEnd };
    if (r.scopeType === "event") {
      put(r.scopeId, r.positionTitle ?? "Committee member", r.positionTitle === "Chair" ? 5 : 4);
    } else if (r.scopeType === "team") {
      const team = teamMap.get(r.scopeId);
      if (!team) continue;
      if (team.eventId) put(team.eventId, r.role === "lead" ? "Team lead" : "Team member", r.role === "lead" ? 3 : 2, team.name);
      else standing.push({ id: r.id, title: r.role === "lead" ? "Team lead" : "Team member", where: team.name, kind: "team", ...term });
    } else if (r.scopeType === "chapter") {
      standing.push({ id: r.id, title: r.positionTitle ?? "Committee member", where: chapterMap.get(r.scopeId)?.name ?? "Chapter", kind: "chapter", ...term });
    } else if (r.scopeType === "branch" && r.role === "excom") {
      standing.push({ id: r.id, title: r.positionTitle ?? "ExCom member", where: "Student Branch ExCom", kind: "branch", ...term });
    }
  }
  for (const s of seats) put(s.eventId, s.role, 1);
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
    return { event, chapterNames: names, role: seat.role, teams: seat.teams, feedback: feedbackMap.get(event.id) ?? null };
  });

  const active = engagements.filter((e) => e.event.status !== "cancelled" && !DONE_EVENT_STATUSES.includes(e.event.status)).sort(byStart(1));
  const past = engagements.filter((e) => DONE_EVENT_STATUSES.includes(e.event.status)).sort(byStart(-1));
  const verified = past.filter((e) => e.feedback?.status === "verified");
  const waiting = past.filter((e) => e.feedback?.status === "submitted");

  return {
    standing,
    /** On the OC of an event that is approved and not over yet. */
    active,
    /** Events that are over, most recent first. */
    past,
    /** Past events still waiting for this person's feedback. A closed event no longer takes any. */
    feedbackDue: past.filter((e) => !e.feedback && !e.event.closedAt),
    awards: awardRows as Award[],
    insights: {
      totalHours: verified.reduce((sum, e) => sum + (e.feedback?.hours ?? 0), 0),
      /** Hours written down but not confirmed by the ExCom yet. */
      pendingHours: waiting.reduce((sum, e) => sum + (e.feedback?.hours ?? 0), 0),
      skills: [...new Set(verified.flatMap((e) => e.feedback?.skills ?? []))],
    },
    /** When they first got a role in the branch. */
    joinedAt: roles[0]?.createdAt ?? null,
  };
});

export type VolunteerRecord = Awaited<ReturnType<typeof getVolunteerRecord>>;

/** Seats this person held before and gave up, most recent first. Kept when a term ends or a title changes. */
export const listPastPositions = cache(async (userId: string, branchId?: string | null) => {
  const db = await getDb();
  return db
    .select()
    .from(pastPositions)
    .where(and(eq(pastPositions.userId, userId), ...(branchId ? [eq(pastPositions.branchId, branchId)] : [])))
    .orderBy(desc(pastPositions.endedOn), desc(pastPositions.createdAt));
});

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

/** Feedback written by other people on events this person runs, still waiting to be verified. */
export async function getFeedbackToVerify(branchId: string, user: CurrentUser) {
  const db = await getDb();
  const rows = await db
    .select({
      feedback: { id: volunteerFeedback.id, userId: volunteerFeedback.userId, hours: volunteerFeedback.hours, submittedAt: volunteerFeedback.submittedAt },
      person: publicUserColumns,
      event: managedEventColumns,
      chapterIds,
    })
    .from(volunteerFeedback)
    .innerJoin(events, eq(events.id, volunteerFeedback.eventId))
    .innerJoin(users, eq(users.id, volunteerFeedback.userId))
    // A closed event is final: nobody can verify anything on it any more.
    .where(and(eq(volunteerFeedback.branchId, branchId), eq(volunteerFeedback.status, "submitted"), isNull(events.closedAt)))
    .orderBy(asc(volunteerFeedback.submittedAt));
  return rows.filter((r) => r.feedback.userId !== user.id && canManageEvent(user, { ...r.event, chapterIds: r.chapterIds }));
}

/** Sidebar badges: things waiting on this person. Cached per request, so a badge is right after every action. */
export const volunteerNavCounts = cache(async (branchId: string, user: CurrentUser) => {
  const db = await getDb();
  // The branch account has no personal volunteering record. Skip rebuilding it on every page.
  if (user.isOwner) {
    const [[letters], requests, toVerify] = await Promise.all([
      db
        .select({ n: count() })
        .from(serviceLetterRequests)
        .where(and(eq(serviceLetterRequests.branchId, branchId), inArray(serviceLetterRequests.status, ["pending", "in_progress"]))),
      getJoinRequests(branchId, user),
      getFeedbackToVerify(branchId, user),
    ]);
    return { feedbackDue: 0, registry: requests.length, letters: letters?.n ?? 0, hours: toVerify.length };
  }
  const canRunEvents = user.roles.some((r) => r.branchId === branchId && (r.role === "excom" || r.role === "owner")) || user.isOwner;
  const [record, [invites], requests, toVerify, [letters]] = await Promise.all([
    getVolunteerRecord(user.id, branchId),
    db
      .select({ n: count() })
      .from(eventVolunteers)
      .innerJoin(events, eq(events.id, eventVolunteers.eventId))
      .where(and(eq(eventVolunteers.userId, user.id), eq(eventVolunteers.branchId, branchId), eq(eventVolunteers.status, "invited"), inArray(events.status, OPEN_EVENT_STATUSES))),
    canRunEvents ? getJoinRequests(branchId, user) : [],
    canRunEvents ? getFeedbackToVerify(branchId, user) : [],
    canManageBranch(user, branchId)
      ? db
          .select({ n: count() })
          .from(serviceLetterRequests)
          .where(and(eq(serviceLetterRequests.branchId, branchId), inArray(serviceLetterRequests.status, ["pending", "in_progress"])))
      : [{ n: 0 }],
  ]);
  return { feedbackDue: record.feedbackDue.length, registry: (invites?.n ?? 0) + requests.length, letters: letters?.n ?? 0, hours: toVerify.length };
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

export type AppreciationLetter = {
  id: string;
  /** The events it covers, in the order they took place. An event deleted since is left out. */
  events: LetterEvent[];
  eventId: string | null;
  status: ServiceLetterStatus;
  eventIds: string[];
  adminNote: string | null;
  note: string | null;
  purpose: string | null;
  createdAt: Date;
  eventTitle: string | null;
};

function coveredIds(l: { eventId: string | null; eventIds: string[] }) {
  return l.eventId ? [l.eventId] : l.eventIds;
}

export type LetterEvent = { id: string; title: string; startsAt: Date | null };

/** Titles and dates of the events named on a set of letters. */
async function letterEvents(ids: string[]): Promise<(on: string[]) => LetterEvent[]> {
  const wanted = [...new Set(ids)].filter(isUuid);
  if (!wanted.length) return () => [];
  const db = await getDb();
  const rows = await db.select({ id: events.id, title: events.title, startsAt: events.startsAt }).from(events).where(inArray(events.id, wanted)).orderBy(sql`${events.startsAt} asc nulls last`);
  return (on: string[]): LetterEvent[] => rows.filter((e) => on.includes(e.id));
}

/** The letter that already covers this event: the per-event request, or an older yearly one that listed it. */
export function letterCovering<T extends { eventId: string | null; eventIds: string[] }>(letters: T[], eventId: string) {
  return letters.find((l) => l.eventId === eventId) ?? letters.find((l) => l.eventId == null && l.eventIds.includes(eventId)) ?? null;
}

/** Every appreciation letter this person has asked for in the branch, newest first. */
export async function listMyLetters(branchId: string, userId: string): Promise<AppreciationLetter[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: serviceLetterRequests.id,
      eventId: serviceLetterRequests.eventId,
      status: serviceLetterRequests.status,
      eventIds: serviceLetterRequests.eventIds,
      adminNote: serviceLetterRequests.adminNote,
      note: serviceLetterRequests.note,
      purpose: serviceLetterRequests.purpose,
      createdAt: serviceLetterRequests.createdAt,
      eventTitle: events.title,
    })
    .from(serviceLetterRequests)
    .leftJoin(events, eq(events.id, serviceLetterRequests.eventId))
    .where(and(eq(serviceLetterRequests.branchId, branchId), eq(serviceLetterRequests.userId, userId)))
    .orderBy(desc(serviceLetterRequests.createdAt));
  const covered = await letterEvents(rows.flatMap((r) => coveredIds(r)));
  return rows.map((r) => {
    const on = covered(coveredIds(r));
    return { ...r, events: on, eventTitle: r.eventTitle ?? (on.length === 1 ? on[0].title : null) };
  });
}

export async function openLetterCount(branchId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ n: count() })
    .from(serviceLetterRequests)
    .where(and(eq(serviceLetterRequests.branchId, branchId), inArray(serviceLetterRequests.status, ["pending", "in_progress"])));
  return row?.n ?? 0;
}

/** The ExCom's queue: open requests first, then by when the letter is needed. Each comes with its events and their verified hours. */
export async function listServiceLetters(branchId: string) {
  const db = await getDb();
  const rows = await db
    .select({
      request: serviceLetterRequests,
      user: { ...userColumnsWithEmail, ieeeMemberId: users.ieeeMemberId },
    })
    .from(serviceLetterRequests)
    .innerJoin(users, eq(users.id, serviceLetterRequests.userId))
    .where(eq(serviceLetterRequests.branchId, branchId))
    .orderBy(sql`case when ${serviceLetterRequests.status} in ('pending', 'in_progress') then 0 else 1 end`, asc(serviceLetterRequests.neededBy));
  const [covered, worked] = await Promise.all([
    letterEvents(rows.flatMap((r) => coveredIds(r.request))),
    rows.length
      ? db
          .select({ eventId: volunteerFeedback.eventId, userId: volunteerFeedback.userId, hours: volunteerFeedback.hours })
          .from(volunteerFeedback)
          .where(and(eq(volunteerFeedback.branchId, branchId), eq(volunteerFeedback.status, "verified"), inArray(volunteerFeedback.userId, [...new Set(rows.map((r) => r.user.id))])))
      : [],
  ]);
  const hours = new Map(worked.map((w) => [`${w.userId}:${w.eventId}`, w.hours]));
  return rows.map((r) => ({
    ...r,
    /** Hours are null while nobody has verified them, and then the letter leaves them out. */
    events: covered(coveredIds(r.request)).map((e) => ({ ...e, hours: hours.get(`${r.user.id}:${e.id}`) ?? null })),
  }));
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
