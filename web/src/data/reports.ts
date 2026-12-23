import { and, asc, count, desc, eq, gte, inArray, isNotNull, lt, notInArray, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db/client";
import { activityLog, chapterCatalog, chapters, eventChapters, events, eventVolunteers, roleAssignments, teams, users, volunteerFeedback } from "@/db/schema";
import type { CurrentUser } from "@/lib/auth";
import { DONE_EVENT_STATUSES, OPEN_EVENT_STATUSES } from "@/lib/constants";
import { eventTiming } from "@/lib/event-places";
import { canManageBranch } from "@/lib/permissions";
import { onSriLankaClock } from "@/lib/time";
import { yearsSince, type BranchYear } from "@/lib/year";
import { chapterIds, chapterNames } from "./events";
import { publicUserColumns } from "./people";

/** What someone may see in the reports: the whole branch (null), or only what these chapters organise. */
export type ReportScope = { chapterIds: string[] | null };

/** The SB ExCom sees the whole branch, a chapter ExCom its own chapters. Null for everyone else. */
export function reportScope(user: CurrentUser, branchId: string): ReportScope | null {
  if (canManageBranch(user, branchId)) return { chapterIds: null };
  const mine = user.roles.filter((r) => r.branchId === branchId && r.scopeType === "chapter" && r.role === "excom").flatMap((r) => (r.scopeId ? [r.scopeId] : []));
  return mine.length ? { chapterIds: mine } : null;
}

type Db = Awaited<ReturnType<typeof getDb>>;

function eventsOf(db: Db, ids: string[]) {
  return db.select({ id: eventChapters.eventId }).from(eventChapters).where(inArray(eventChapters.chapterId, ids));
}

function eventScope(db: Db, scope: ReportScope): SQL[] {
  return scope.chapterIds ? [inArray(events.id, eventsOf(db, scope.chapterIds))] : [];
}

// An event with no date falls in the year its report came in, or the year it was added.
const heldAt = sql`coalesce(${events.startsAt}, ${events.reportSubmittedAt}, ${events.createdAt})`;
// The rule data/stats.ts uses for everyone's yearly hours, so the totals here agree with it.
const workedAt = sql`coalesce(${events.startsAt}, ${volunteerFeedback.submittedAt})`;

function within(moment: SQL, year: BranchYear) {
  return and(gte(moment, year.from.toISOString()), lt(moment, year.to.toISOString()))!;
}

/** The years to pick from, newest first, back to the first event or anything else on record. */
export async function reportYears(branchId: string, startMonth: number, scope: ReportScope) {
  const db = await getDb();
  const [[event], [activity]] = await Promise.all([
    db
      .select({ first: sql<Date | null>`min(${heldAt})`.mapWith(events.createdAt) })
      .from(events)
      .where(and(eq(events.branchId, branchId), ...eventScope(db, scope))),
    db.select({ first: activityLog.createdAt }).from(activityLog).where(eq(activityLog.branchId, branchId)).orderBy(asc(activityLog.createdAt)).limit(1),
  ]);
  const first = [event?.first, activity?.first].filter((d): d is Date => !!d).sort((a, b) => a.getTime() - b.getTime())[0];
  return yearsSince(first ?? null, startMonth);
}

// ---------- One year in numbers ----------

const eventColumns = {
  id: events.id,
  title: events.title,
  type: events.type,
  status: events.status,
  startsAt: events.startsAt,
  endsAt: events.endsAt,
  venue: events.venue,
  isOnline: events.isOnline,
  attendeeCount: events.attendeeCount,
  guestCount: events.guestCount,
  budgetEstimate: events.budgetEstimate,
  budgetActual: events.budgetActual,
  reportSubmittedAt: events.reportSubmittedAt,
  closedAt: events.closedAt,
  createdAt: events.createdAt,
  chairNames: events.chairNames,
};

/** Everyone with a seat on these events: the committee, a team, or signed up as a volunteer. */
async function seatsOn(db: Db, eventIds: string[]) {
  if (!eventIds.length) return [];
  const [committee, team, volunteers] = await Promise.all([
    db
      .select({ eventId: sql<string>`${roleAssignments.scopeId}`, userId: roleAssignments.userId })
      .from(roleAssignments)
      .where(and(eq(roleAssignments.scopeType, "event"), inArray(roleAssignments.scopeId, eventIds))),
    db
      .select({ eventId: sql<string>`${teams.eventId}`, userId: roleAssignments.userId })
      .from(roleAssignments)
      .innerJoin(teams, eq(teams.id, roleAssignments.scopeId))
      .where(and(eq(roleAssignments.scopeType, "team"), inArray(teams.eventId, eventIds))),
    db
      .select({ eventId: eventVolunteers.eventId, userId: eventVolunteers.userId })
      .from(eventVolunteers)
      .where(and(eq(eventVolunteers.status, "registered"), inArray(eventVolunteers.eventId, eventIds))),
  ]);
  return [...committee, ...team, ...volunteers];
}

const monthOf = (d: Date) => {
  const s = onSriLankaClock(d);
  return s.getFullYear() * 12 + s.getMonth();
};

/**
 * Everything the reports say about one branch year. A joint event counts for each chapter that ran
 * it, but the totals are added up from the events themselves, so there it counts once.
 */
export async function yearReport(branchId: string, year: BranchYear, scope: ReportScope) {
  const db = await getDb();
  const mine = [eq(events.branchId, branchId), ...eventScope(db, scope)];
  const [eventRows, feedback, chapterRows] = await Promise.all([
    db
      .select({ event: eventColumns, chapterNames, chapterIds, lead: { firstName: users.firstName, lastName: users.lastName } })
      .from(events)
      .leftJoin(users, eq(users.id, events.leadUserId))
      .where(and(...mine, within(heldAt, year)))
      .orderBy(desc(heldAt), asc(events.title)),
    // Feedback for the year's work, plus any other feedback on the events listed above.
    db
      .select({
        eventId: volunteerFeedback.eventId,
        userId: volunteerFeedback.userId,
        status: volunteerFeedback.status,
        hours: volunteerFeedback.hours,
        submittedAt: volunteerFeedback.submittedAt,
        startsAt: events.startsAt,
        chapterIds,
      })
      .from(volunteerFeedback)
      .innerJoin(events, eq(events.id, volunteerFeedback.eventId))
      .where(and(...mine, or(within(workedAt, year), within(heldAt, year)))),
    db
      .select({ id: chapters.id, name: chapters.name, slug: chapters.slug })
      .from(chapters)
      .innerJoin(chapterCatalog, eq(chapterCatalog.id, chapters.catalogId))
      .where(and(eq(chapters.branchId, branchId), ...(scope.chapterIds ? [inArray(chapters.id, scope.chapterIds)] : [])))
      .orderBy(asc(chapterCatalog.sortOrder), asc(chapters.name)),
  ]);
  const seats = await seatsOn(db, eventRows.map((r) => r.event.id));

  // Someone taken off an event after writing down their hours still worked on it.
  const peopleOn = new Map<string, Set<string>>();
  for (const s of [...seats, ...feedback]) peopleOn.set(s.eventId, (peopleOn.get(s.eventId) ?? new Set()).add(s.userId));
  const feedbackOn = new Map<string, typeof feedback>();
  for (const f of feedback) feedbackOn.set(f.eventId, [...(feedbackOn.get(f.eventId) ?? []), f]);

  const list = eventRows.map(({ event, ...rest }) => {
    const rows = feedbackOn.get(event.id) ?? [];
    const waiting = rows.filter((f) => f.status === "submitted");
    return {
      ...event,
      ...rest,
      held: DONE_EVENT_STATUSES.includes(event.status),
      /** Its day has passed, but nobody marked it as completed. */
      overdue: OPEN_EVENT_STATUSES.includes(event.status) && eventTiming(event) === "passed",
      volunteers: peopleOn.get(event.id)?.size ?? 0,
      verified: rows.filter((f) => f.status === "verified").reduce((sum, f) => sum + f.hours, 0),
      waiting: waiting.reduce((sum, f) => sum + f.hours, 0),
      waitingPeople: waiting.length,
    };
  });

  const held = list.filter((e) => e.held);
  const work = feedback.map((f) => ({ ...f, at: f.startsAt ?? f.submittedAt })).filter((f) => f.at >= year.from && f.at < year.to);
  const sumUp = (of: typeof held, done: typeof work) => {
    const verified = done.filter((f) => f.status === "verified");
    const waiting = done.filter((f) => f.status === "submitted");
    return {
      events: of.length,
      volunteers: new Set(of.flatMap((e) => [...(peopleOn.get(e.id) ?? [])])).size,
      hours: verified.reduce((sum, f) => sum + f.hours, 0),
      waiting: waiting.reduce((sum, f) => sum + f.hours, 0),
      waitingPeople: new Set(waiting.map((f) => f.userId)).size,
    };
  };

  const firstMonth = monthOf(year.from);
  const months = Array.from({ length: 12 }, (_, i) => ({
    year: Math.floor((firstMonth + i) / 12),
    /** 0-11, like Date. */
    month: (firstMonth + i) % 12,
    events: held.filter((e) => monthOf(e.startsAt ?? e.reportSubmittedAt ?? e.createdAt) === firstMonth + i).length,
    hours: work.filter((f) => f.status === "verified" && monthOf(f.at) === firstMonth + i).reduce((sum, f) => sum + f.hours, 0),
  }));

  const perChapter = chapterRows.map((c) => ({ ...c, ...sumUp(held.filter((e) => e.chapterIds.includes(c.id)), work.filter((f) => f.chapterIds.includes(c.id))) }));
  const noChapter = sumUp(held.filter((e) => !e.chapterIds.length), work.filter((f) => !f.chapterIds.length));

  return {
    year,
    totals: sumUp(held, work),
    months,
    chapters: perChapter,
    /** Events the branch ran itself, with no chapter. Never in a chapter ExCom's report. */
    noChapter: scope.chapterIds ? null : noChapter,
    /** Held events run by more than one chapter. */
    joint: held.filter((e) => e.chapterIds.length > 1).length,
    /** Every event dated in the year, whatever its status, newest first. */
    events: list,
  };
}

export type YearReport = Awaited<ReturnType<typeof yearReport>>;
export type ReportEvent = YearReport["events"][number];

/** Over, or should be, and not closed yet. */
export function stillOpen(e: ReportEvent) {
  return e.overdue || (e.held && !e.closedAt);
}

// ---------- Volunteer hours, one line per person and event ----------

export async function hoursRows(branchId: string, year: BranchYear, scope: ReportScope) {
  const db = await getDb();
  const verifier = alias(users, "verifier");
  return db
    .select({
      event: { title: events.title, startsAt: events.startsAt },
      chapterNames,
      person: { firstName: users.firstName, lastName: users.lastName, email: users.email, ieeeMemberNumber: users.ieeeMemberNumber },
      status: volunteerFeedback.status,
      hours: volunteerFeedback.hours,
      impactStatement: volunteerFeedback.impactStatement,
      submittedAt: volunteerFeedback.submittedAt,
      verifiedAt: volunteerFeedback.verifiedAt,
      verifier: { firstName: verifier.firstName, lastName: verifier.lastName },
    })
    .from(volunteerFeedback)
    .innerJoin(events, eq(events.id, volunteerFeedback.eventId))
    .innerJoin(users, eq(users.id, volunteerFeedback.userId))
    .leftJoin(verifier, eq(verifier.id, volunteerFeedback.verifiedById))
    .where(and(eq(events.branchId, branchId), ...eventScope(db, scope), within(workedAt, year)))
    .orderBy(desc(workedAt), asc(events.title), asc(users.firstName), asc(users.lastName));
}

// ---------- Activity ----------

const KINDS = [
  { key: "events", label: "Events", words: ["event"] },
  { key: "volunteers", label: "Volunteers", words: ["oc"] },
  { key: "hours", label: "Hours", words: ["feedback"] },
  { key: "people", label: "People and teams", words: ["role", "member", "user", "team"] },
  { key: "letters", label: "Letters and awards", words: ["letter", "award"] },
  { key: "other", label: "Everything else", words: [] },
] as const;
export type ActivityKind = (typeof KINDS)[number]["key"];

// Letters are the SB ExCom's to handle, and the rest of these are about the whole branch.
const BRANCH_ONLY: ActivityKind[] = ["letters", "other"];

export function activityKinds(scope: ReportScope) {
  return KINDS.filter((k) => !scope.chapterIds || !BRANCH_ONLY.includes(k.key));
}

/** The part of an action before the dot: "event.closed" is about an event. */
const actionWord = sql<string>`split_part(${activityLog.action}, '.', 1)`;

export function activityKindLabel(action: string) {
  const word = action.split(".")[0];
  return KINDS.find((k) => (k.words as readonly string[]).includes(word))?.label ?? "Everything else";
}

function activityWhere(db: Db, branchId: string, year: BranchYear, scope: ReportScope) {
  const conds: SQL[] = [eq(activityLog.branchId, branchId), gte(activityLog.createdAt, year.from), lt(activityLog.createdAt, year.to)];
  if (scope.chapterIds) {
    const theirEvents = eventsOf(db, scope.chapterIds);
    const theirTeams = db.select({ id: teams.id }).from(teams).where(or(inArray(teams.chapterId, scope.chapterIds), inArray(teams.eventId, theirEvents)));
    conds.push(
      or(
        and(eq(activityLog.entityType, "event"), inArray(activityLog.entityId, theirEvents)),
        and(eq(activityLog.entityType, "team"), inArray(activityLog.entityId, theirTeams)),
      )!,
      inArray(actionWord, activityKinds(scope).flatMap((k) => [...k.words])),
    );
  }
  return conds;
}

/** Everyone who did something in the year, for the person filter. */
export async function activityPeople(branchId: string, year: BranchYear, scope: ReportScope) {
  const db = await getDb();
  return db
    .selectDistinct({ id: users.id, firstName: users.firstName, lastName: users.lastName })
    .from(activityLog)
    .innerJoin(users, eq(users.id, activityLog.actorUserId))
    .where(and(...activityWhere(db, branchId, year, scope), isNotNull(activityLog.actorUserId)))
    .orderBy(asc(users.firstName), asc(users.lastName));
}

const ACTIVITY_PAGE = 30;

export async function activityPage(branchId: string, year: BranchYear, scope: ReportScope, filter: { kind: ActivityKind | null; personId: string | null; page: number }) {
  const db = await getDb();
  const conds = activityWhere(db, branchId, year, scope);
  if (filter.personId) conds.push(eq(activityLog.actorUserId, filter.personId));
  if (filter.kind === "other") conds.push(notInArray(actionWord, KINDS.flatMap((k) => [...k.words])));
  else if (filter.kind) conds.push(inArray(actionWord, [...KINDS.find((k) => k.key === filter.kind)!.words]));
  const where = and(...conds);

  const [{ total }] = await db.select({ total: count() }).from(activityLog).where(where);
  const pages = Math.max(1, Math.ceil(total / ACTIVITY_PAGE));
  // A page number past the end (an old link, or a filter that shortened the list) shows the last page.
  const page = Math.min(Math.max(0, filter.page), pages - 1);
  const rows = total
    ? await db
        .select({
          id: activityLog.id,
          summary: activityLog.summary,
          createdAt: activityLog.createdAt,
          actor: publicUserColumns,
          // Empty once the event is deleted, so there is no link to nowhere.
          eventId: events.id,
        })
        .from(activityLog)
        .leftJoin(users, eq(users.id, activityLog.actorUserId))
        .leftJoin(events, and(eq(activityLog.entityType, "event"), eq(events.id, activityLog.entityId)))
        .where(where)
        .orderBy(desc(activityLog.createdAt), desc(activityLog.id))
        .limit(ACTIVITY_PAGE)
        .offset(page * ACTIVITY_PAGE)
    : [];
  return { rows, total, page, pages };
}

/** The whole year's activity for the download, newest first. */
export async function activityRows(branchId: string, year: BranchYear, scope: ReportScope) {
  const db = await getDb();
  return db
    .select({ action: activityLog.action, summary: activityLog.summary, createdAt: activityLog.createdAt, actor: { firstName: users.firstName, lastName: users.lastName } })
    .from(activityLog)
    .leftJoin(users, eq(users.id, activityLog.actorUserId))
    .where(and(...activityWhere(db, branchId, year, scope)))
    .orderBy(desc(activityLog.createdAt), desc(activityLog.id));
}
