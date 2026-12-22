"use server";

import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { acceptJoinRequest } from "@/actions/join-requests";
import { getDb, type Db } from "@/db/client";
import { awards, events, eventVolunteers, leadershipPollEnum, serviceLetterRequests, serviceLetterStatusEnum, studentBranches, users, volunteerFeedback } from "@/db/schema";
import { feedbackStamp } from "@/data/hours";
import { atEventLimit } from "@/data/stats";
import { findSeat, getVolunteerRecord } from "@/data/volunteering";
import { getCurrentUser } from "@/lib/auth";
import { fail, fromZod, idOf, SIGNED_OUT, str, strList, succeed, type ActionState } from "@/lib/action-state";
import { logActivity } from "@/lib/activity";
import { categoryByTitle, lockAwards, reopenNominations, sameTitle, settleNominations, yearWinner } from "@/lib/award-rules";
import { awardPeriod, DONE_EVENT_STATUSES, LETTER_PURPOSES, OPEN_EVENT_STATUSES, SERVICE_LETTER_STATUS_LABELS, SKILLS, UNUSUAL_HOURS } from "@/lib/constants";
import { withChapters } from "@/lib/event-chapters";
import { eventTiming, placesOf, placeTotals } from "@/lib/event-places";
import { fillSeat } from "@/lib/event-seat";
import { isUuid, NO_ID } from "@/lib/ids";
import { inBranch, personName } from "@/lib/membership";
import { branchExcomIds, eventOrganiserIds, notify } from "@/lib/notify";
import { needsEnglish } from "@/lib/pdf-text";
import { canManageBranch, canManageEvent, isInBranch } from "@/lib/permissions";
import { estimatedDelivery } from "@/lib/service-letter";
import { dayKey } from "@/lib/time";
import { fullName, pluralize } from "@/lib/utils";
import { yearStartOf } from "@/lib/year";

async function loadEvent(eventId: string) {
  if (!isUuid(eventId)) return null;
  const db = await getDb();
  const [row] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  return row ? withChapters(db, row) : null;
}

async function loadBranch(branchId: string, db?: Db) {
  const [row] = await (db ?? (await getDb())).select().from(studentBranches).where(eq(studentBranches.id, branchId)).limit(1);
  return row!;
}

const CLOSED = "This event is closed, so its people and hours are final. The SB ExCom can reopen it.";

/** Why a volunteer cannot take one more event right now, or null when they can. */
async function limitReason(userId: string, branchId: string, db?: Db) {
  const branch = await loadBranch(branchId, db);
  if (!(await atEventLimit(userId, branch, db))) return null;
  return `You are already on ${pluralize(branch.maxActiveEvents, "event")}, the most at one time. Finish one first, or ask the organisers to add you.`;
}

// ---------- Open events: the volunteer's side ----------

/** A volunteer asks to join an event's OC. The organisers confirm it. */
export async function askToVolunteer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const ev = await loadEvent(idOf(fd, "eventId"));
  if (!ev) return fail("Event not found.");
  if (!isInBranch(me, ev.branchId)) return fail("Join the branch first.");
  if (me.isOwner) return fail("The Student Branch account does not take a seat on an OC.");
  if (!OPEN_EVENT_STATUSES.includes(ev.status)) return fail("This event is not taking volunteers.");
  if (eventTiming(ev) === "passed") return fail("This event has already happened.");
  if (ev.joinBy && ev.joinBy < dayKey()) return fail("The last day to join this event has passed.");
  if (await findSeat(ev.id, me.id)) return fail("You are already on this event.");
  const db = await getDb();
  const [existing] = await db
    .select({ status: eventVolunteers.status })
    .from(eventVolunteers)
    .where(and(eq(eventVolunteers.eventId, ev.id), eq(eventVolunteers.userId, me.id)))
    .limit(1);
  if (existing?.status === "invited") return fail("You already have an invitation for this event. Accept it instead.");
  if (existing) return succeed("Your request is already with the organisers.");
  const limit = await limitReason(me.id, ev.branchId);
  if (limit) return fail(limit);

  // They pick one of the jobs the organisers listed, when there are any.
  const picked = str(fd, "role");
  const job = ev.rolesNeeded.find((r) => r.role === picked);
  if (picked && !job) return fail("That job is no longer on the list. Pick another.", { role: "Pick again" });
  if (ev.rolesNeeded.length) {
    const taken = await db.select({ role: eventVolunteers.role }).from(eventVolunteers).where(and(eq(eventVolunteers.eventId, ev.id), eq(eventVolunteers.status, "registered")));
    const places = placesOf(ev.rolesNeeded, taken.map((t) => t.role));
    if (placeTotals(places).left === 0) return fail("All places on this event are taken.");
    if (job && !places.find((p) => p.role === job.role)?.left) return fail("Those places have just been filled. Pick another job.", { role: "Full" });
  }

  // Two quick taps send two requests; the second finds the first and changes nothing.
  const [asked] = await db
    .insert(eventVolunteers)
    .values({ branchId: ev.branchId, eventId: ev.id, userId: me.id, status: "requested", role: job?.role ?? "Volunteer", note: str(fd, "note").slice(0, 300) || null })
    .onConflictDoNothing()
    .returning({ id: eventVolunteers.id });
  if (!asked) return succeed("Your request is already with the organisers.");
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "oc.requested", entityType: "event", entityId: ev.id, summary: `${fullName(me)} asked to volunteer for "${ev.title}"` });
  await notify(db, await eventOrganiserIds(db, ev), { branchId: ev.branchId, kind: "volunteer", title: `${fullName(me)} wants to volunteer for "${ev.title}"`, body: job ? `As ${job.role}` : null, path: "/registry" }, me.id);
  revalidatePath("/", "layout");
  return succeed("Request sent. The organisers will confirm your seat.");
}

/** Accept or decline an invitation from the organisers. */
export async function respondToInvite(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const ev = await loadEvent(idOf(fd, "eventId"));
  if (!ev) return fail("Event not found.");
  const accept = str(fd, "answer") === "accept";
  const db = await getDb();
  const mine = and(eq(eventVolunteers.eventId, ev.id), eq(eventVolunteers.userId, me.id));
  const [seat] = await db.select().from(eventVolunteers).where(mine).limit(1);
  if (!seat || seat.status !== "invited") return fail("There is no open invitation for you on this event.");

  if (!accept) {
    await db.delete(eventVolunteers).where(mine);
    await notify(db, [seat.invitedById], { branchId: ev.branchId, kind: "volunteer", title: `${fullName(me)} can't make "${ev.title}"`, path: `/events/${ev.id}` }, me.id);
    revalidatePath("/", "layout");
    return succeed("Invitation declined.");
  }
  if (!OPEN_EVENT_STATUSES.includes(ev.status)) return fail("This event is no longer taking volunteers.");
  const problem = await fillSeat(
    db,
    { id: seat.id, eventId: ev.id, status: "invited", role: seat.role },
    (jobTitle) => `${jobTitle} was just filled. Ask the organisers if they have another job for you.`,
    async (tx) => {
      // Two invitations accepted at the same moment: the second waits here, and then counts the first.
      await tx.select({ id: users.id }).from(users).where(eq(users.id, me.id)).for("no key update");
      return limitReason(me.id, ev.branchId, tx);
    },
  );
  if (problem) {
    revalidatePath("/", "layout");
    return fail(problem);
  }
  await notify(db, [seat.invitedById], { branchId: ev.branchId, kind: "volunteer", title: `${fullName(me)} accepted your invitation to "${ev.title}"`, path: `/events/${ev.id}` }, me.id);
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "oc.registered", entityType: "event", entityId: ev.id, summary: `${fullName(me)} joined the OC of "${ev.title}"` });
  revalidatePath("/", "layout");
  return succeed("You're volunteering for this event.");
}

/** Take back a request, or leave an OC joined through the registry. Frees the slot. */
export async function withdrawFromEvent(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const ev = await loadEvent(idOf(fd, "eventId"));
  if (!ev) return fail("Event not found.");
  const db = await getDb();
  const mine = and(eq(eventVolunteers.eventId, ev.id), eq(eventVolunteers.userId, me.id));
  const [seat] = await db.select().from(eventVolunteers).where(mine).limit(1);
  if (!seat || seat.status === "invited") return fail("You are not registered for this event.");
  if (seat.status === "registered" && DONE_EVENT_STATUSES.includes(ev.status)) return fail("This event is over, so it stays on your record.");
  await db.delete(eventVolunteers).where(mine);
  if (seat.status === "registered") {
    await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "oc.withdrew", entityType: "event", entityId: ev.id, summary: `${fullName(me)} left the OC of "${ev.title}"` });
    await notify(db, await eventOrganiserIds(db, ev), { branchId: ev.branchId, kind: "volunteer", title: `${fullName(me)} left "${ev.title}"`, path: `/events/${ev.id}` }, me.id);
  }
  revalidatePath("/", "layout");
  return succeed(seat.status === "registered" ? "You have left this event." : "Request withdrawn.");
}

// ---------- Project registry: the organisers' side ----------

/** Invite someone to the OC (they confirm), or add them straight away. */
export async function inviteVolunteer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const ev = await loadEvent(idOf(fd, "eventId"));
  if (!ev) return fail("Event not found.");
  if (!canManageEvent(me, ev)) return fail("Only the people running this event can add volunteers.");
  if (ev.status === "cancelled") return fail("This event was cancelled.");
  if (ev.status === "proposed") return fail("You can add volunteers once the event is approved.");
  if (ev.closedAt) return fail(CLOSED);
  const userId = idOf(fd, "userId");
  if (!userId) return fail("Pick a person.", { userId: "Required" });
  const db = await getDb();
  if (!(await inBranch(db, userId, ev.branchId))) return fail("That person is not part of this branch yet.");
  const role = str(fd, "role").slice(0, 60) || "Volunteer";
  // Nobody can accept an invitation to an event that is already over, so that is always a straight add.
  const direct = str(fd, "mode") === "add" || DONE_EVENT_STATUSES.includes(ev.status);
  const [target] = await db.select({ firstName: users.firstName, lastName: users.lastName, isOwner: users.isOwner }).from(users).where(eq(users.id, userId)).limit(1);
  if (!target) return fail("That person no longer exists.");
  if (target.isOwner) return fail("The Student Branch account does not take a seat on an OC.");
  const name = fullName(target);
  if (await findSeat(ev.id, userId)) return fail(`${name} is already on this event.`);

  // Someone who already asked to join does not need a second confirmation.
  const [asked] = await db
    .select({ status: eventVolunteers.status })
    .from(eventVolunteers)
    .where(and(eq(eventVolunteers.eventId, ev.id), eq(eventVolunteers.userId, userId)))
    .limit(1);
  const joins = direct || asked?.status === "requested";
  const status = joins ? "registered" : "invited";
  await db
    .insert(eventVolunteers)
    .values({ branchId: ev.branchId, eventId: ev.id, userId, role, status, invitedById: me.id })
    .onConflictDoUpdate({ target: [eventVolunteers.eventId, eventVolunteers.userId], set: { role, status, invitedById: me.id, updatedAt: new Date() } });
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: joins ? "oc.added" : "oc.invited", entityType: "event", entityId: ev.id, summary: `${name} ${joins ? "added to" : "invited to"} the OC of "${ev.title}" as ${role}` });
  const note = { branchId: ev.branchId, kind: "volunteer" as const, body: `As ${role}` };
  if (!joins) await notify(db, [userId], { ...note, title: `You're invited to volunteer for "${ev.title}"`, path: "/registry" }, me.id);
  else if (DONE_EVENT_STATUSES.includes(ev.status)) await notify(db, [userId], { ...note, kind: "feedback", title: `"${ev.title}" is on your record`, body: "Add your hours and what you did.", path: `/volunteer/feedback/${ev.id}` }, me.id);
  else await notify(db, [userId], { ...note, title: `You're volunteering for "${ev.title}"`, path: `/events/${ev.id}` }, me.id);
  revalidatePath("/", "layout");
  return succeed(joins ? `${name} is volunteering for this event.` : `${name} invited. They confirm from Join an event.`);
}

async function loadManagedSeat(seatId: string) {
  const me = await getCurrentUser();
  if (!me) return { error: fail(SIGNED_OUT) };
  if (!isUuid(seatId)) return { error: fail("Not found.") };
  const db = await getDb();
  const [seat] = await db.select().from(eventVolunteers).where(eq(eventVolunteers.id, seatId)).limit(1);
  const ev = seat ? await loadEvent(seat.eventId) : null;
  if (!seat || !ev) return { error: fail("Not found.") };
  if (!canManageEvent(me, ev)) return { error: fail("Not allowed.") };
  if (ev.closedAt) return { error: fail(CLOSED) };
  return { me, db, seat, ev };
}

/** Decline a volunteer who asked to join. Saying yes is acceptJoinRequest. */
export async function reviewJoinRequest(fd: FormData): Promise<ActionState> {
  if (str(fd, "answer") === "accept") return acceptJoinRequest(fd);
  const ctx = await loadManagedSeat(idOf(fd, "seatId"));
  if ("error" in ctx) return ctx.error!;
  const { me, db, seat, ev } = ctx;
  if (seat.status !== "requested") return fail("This request was already handled.");
  const name = await personName(db, seat.userId);
  await db.delete(eventVolunteers).where(eq(eventVolunteers.id, seat.id));
  await notify(db, [seat.userId], { branchId: ev.branchId, kind: "volunteer", title: `"${ev.title}" could not take you this time`, body: "Thanks for offering. Have a look at the other open events.", path: "/registry" }, me.id);
  revalidatePath("/", "layout");
  return succeed(`${name}'s request declined.`);
}

/** Take someone off the OC, or cancel an invitation that was not answered. */
export async function removeVolunteer(fd: FormData): Promise<ActionState> {
  const ctx = await loadManagedSeat(idOf(fd, "seatId"));
  if ("error" in ctx) return ctx.error!;
  const { me, db, seat, ev } = ctx;
  const name = await personName(db, seat.userId);
  await db.delete(eventVolunteers).where(eq(eventVolunteers.id, seat.id));
  if (seat.status === "registered") {
    await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "oc.removed", entityType: "event", entityId: ev.id, summary: `${name} removed from the OC of "${ev.title}"` });
  }
  revalidatePath("/", "layout");
  return succeed(seat.status === "registered" ? `${name} removed from the OC.` : "Invitation cancelled.");
}

// ---------- Post-event feedback ----------

const feedbackSchema = z.object({
  impactStatement: z.string().min(20, "A couple of sentences, please").max(2000),
  skills: z
    .array(z.enum(SKILLS))
    .min(1, "Pick at least one skill")
    .max(8, "Pick up to 8"),
  hours: z.coerce.number().int("Whole hours").min(1, "At least 1 hour").max(500, "That is a lot of hours"),
});

/** The volunteer's own account of an event that is over. Can be edited until the ExCom verifies it. */
export async function submitFeedback(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const ev = await loadEvent(idOf(fd, "eventId"));
  if (!ev) return fail("Event not found.");
  if (!DONE_EVENT_STATUSES.includes(ev.status)) return fail("Feedback opens once the event is marked completed.");
  if (ev.closedAt) return fail(CLOSED);
  if (!(await findSeat(ev.id, me.id))) return fail("You were not on this event's OC.");
  const parsed = feedbackSchema.safeParse({ impactStatement: str(fd, "impactStatement"), skills: strList(fd, "skills"), hours: str(fd, "hours") });
  if (!parsed.success) return fromZod(parsed.error);
  const f = parsed.data;

  const db = await getDb();
  const [existing] = await db
    .select({ status: volunteerFeedback.status })
    .from(volunteerFeedback)
    .where(and(eq(volunteerFeedback.eventId, ev.id), eq(volunteerFeedback.userId, me.id)))
    .limit(1);
  if (existing?.status === "verified") return fail("This feedback was already verified by the ExCom.");
  const values = { impactStatement: f.impactStatement, skills: f.skills as string[], hours: f.hours, submittedAt: new Date() };
  // Someone may verify it in the same moment. What they verified must not change afterwards.
  const saved = await db.transaction(async (tx) => {
    // Holds off anyone closing the event until these hours are in, so none are left behind on a closed one.
    const [now] = await tx.select({ closedAt: events.closedAt }).from(events).where(eq(events.id, ev.id)).for("share");
    if (!now || now.closedAt) return null;
    return tx
      .insert(volunteerFeedback)
      .values({ branchId: ev.branchId, eventId: ev.id, userId: me.id, ...values })
      .onConflictDoUpdate({ target: [volunteerFeedback.eventId, volunteerFeedback.userId], set: { ...values, updatedAt: new Date() }, setWhere: eq(volunteerFeedback.status, "submitted") })
      .returning({ id: volunteerFeedback.id });
  });
  if (!saved) return fail(CLOSED);
  if (!saved.length) return fail("This feedback was already verified by the ExCom.");
  if (!existing) {
    await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "feedback.submitted", entityType: "event", entityId: ev.id, summary: `${fullName(me)} shared feedback on "${ev.title}"` });
    await notify(db, await eventOrganiserIds(db, ev), { branchId: ev.branchId, kind: "feedback", title: `${fullName(me)} added ${pluralize(f.hours, "hour")} for "${ev.title}"`, body: "Waiting for you to verify.", path: "/hours" }, me.id);
  }
  revalidatePath("/", "layout");
  return succeed("Thanks. Your feedback is with the ExCom to verify.");
}

const verifySchema = z.object({
  excomComment: z.string().min(10, "A sentence or two").max(600),
  performanceRating: z.coerce.number().int().min(1, "Rate 1 to 5").max(5, "Rate 1 to 5"),
  leadershipPoll: z.enum(leadershipPollEnum.enumValues),
  hours: z.coerce.number().int().min(0).max(500),
});

/** This row, unless its volunteer has edited it since we read it. The database keeps finer time than JavaScript. */
const asRead = (r: { id: string; submittedAt: Date }) => and(eq(volunteerFeedback.id, r.id), sql`date_trunc('milliseconds', ${volunteerFeedback.submittedAt}) = ${r.submittedAt.toISOString()}::timestamptz`);

/** The people running the event confirm a volunteer's feedback and add a recommendation. Never their own. */
export async function verifyFeedback(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const feedbackId = idOf(fd, "feedbackId");
  if (!isUuid(feedbackId)) return fail("Feedback not found.");
  const db = await getDb();
  const [row] = await db.select().from(volunteerFeedback).where(eq(volunteerFeedback.id, feedbackId)).limit(1);
  const ev = row ? await loadEvent(row.eventId) : null;
  if (!row || !ev) return fail("Feedback not found.");
  if (!canManageEvent(me, ev)) return fail("Only the people running this event can verify feedback.");
  if (row.userId === me.id) return fail("Someone else on the committee has to verify your own feedback.");
  if (ev.closedAt) return fail(CLOSED);
  if (row.status !== "submitted") return fail("Someone else verified those hours a moment ago.");
  if (str(fd, "seen") !== `${row.id}:${feedbackStamp(row)}`) {
    revalidatePath("/", "layout");
    return fail(`${await personName(db, row.userId)} changed their feedback after you opened this. Read it again, then verify.`);
  }
  const parsed = verifySchema.safeParse({
    excomComment: str(fd, "excomComment"),
    performanceRating: str(fd, "performanceRating"),
    leadershipPoll: str(fd, "leadershipPoll"),
    hours: str(fd, "hours"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const v = parsed.data;
  const english = needsEnglish(v.excomComment);
  if (english) return fail(english, { excomComment: english });
  const done = await db
    .update(volunteerFeedback)
    .set({ status: "verified", excomComment: v.excomComment, performanceRating: v.performanceRating, leadershipPoll: v.leadershipPoll, hours: v.hours, verifiedById: me.id, verifiedAt: new Date(), updatedAt: new Date() })
    .where(and(asRead(row), eq(volunteerFeedback.status, "submitted")))
    .returning({ id: volunteerFeedback.id });
  if (!done.length) {
    revalidatePath("/", "layout");
    return fail("Those hours were changed or verified a moment ago. Have another look.");
  }
  const name = await personName(db, row.userId);
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "feedback.verified", entityType: "event", entityId: ev.id, summary: `${name}'s work on "${ev.title}" was verified (${v.hours} h)` });
  await notify(db, [row.userId], { branchId: ev.branchId, kind: "feedback", title: `${pluralize(v.hours, "hour")} verified for "${ev.title}"`, body: v.excomComment, path: "/volunteer" }, me.id);
  revalidatePath("/", "layout");
  return succeed(`Verified. It now shows on ${name}'s record.`);
}

/**
 * Confirms hours as they were written, one row or everything ticked. A comment, a rating or a
 * corrected number still goes through verifyFeedback, before or after.
 */
export async function verifyHours(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const ids = [...new Set(strList(fd, "feedbackId").filter(isUuid))].slice(0, 500);
  if (!ids.length) return fail("Pick at least one.");
  // The Hours page also says which version of each row it showed.
  const stamps = new Map(strList(fd, "seen").map((s) => s.split(":") as [string, string]));
  const db = await getDb();
  const rows = (await db.select().from(volunteerFeedback).where(and(inArray(volunteerFeedback.id, ids), eq(volunteerFeedback.status, "submitted")))).filter((r) => (stamps.get(r.id) ?? feedbackStamp(r)) === feedbackStamp(r));
  if (!rows.length) return fail("Those hours were already verified.");
  const usual = rows.filter((r) => r.hours <= UNUSUAL_HOURS);
  if (!usual.length) return fail(`More than ${UNUSUAL_HOURS} hours on one event needs a closer look. Open Review, correct the hours if they are off, then verify.`);
  const byEvent = new Map<string, typeof rows>();
  for (const row of usual) byEvent.set(row.eventId, [...(byEvent.get(row.eventId) ?? []), row]);
  let done = 0;
  for (const [eventId, list] of byEvent) {
    const ev = await loadEvent(eventId);
    if (!ev || ev.closedAt || !canManageEvent(me, ev)) continue;
    const others = list.filter((r) => r.userId !== me.id);
    if (!others.length) continue;
    const verified = await db
      .update(volunteerFeedback)
      .set({ status: "verified", verifiedById: me.id, verifiedAt: new Date(), updatedAt: new Date() })
      .where(and(or(...others.map(asRead)), eq(volunteerFeedback.status, "submitted")))
      .returning({ userId: volunteerFeedback.userId, hours: volunteerFeedback.hours });
    if (!verified.length) continue;
    done += verified.length;
    const hours = verified.reduce((sum, r) => sum + r.hours, 0);
    await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "feedback.verified", entityType: "event", entityId: ev.id, summary: `${pluralize(verified.length, "person's", "people's")} work on "${ev.title}" was verified (${hours} h)` });
    for (const r of verified) await notify(db, [r.userId], { branchId: ev.branchId, kind: "feedback", title: `${pluralize(r.hours, "hour")} verified for "${ev.title}"`, path: "/volunteer" }, me.id);
  }
  if (!done) return fail("You can't verify those. Your own hours need someone else on the committee.");
  revalidatePath("/", "layout");
  const large = rows.length - usual.length;
  return succeed(`Verified ${pluralize(done, "entry", "entries")}.${large ? ` ${large} with more than ${UNUSUAL_HOURS} hours ${large === 1 ? "is" : "are"} left for you to review.` : ""}`);
}

// ---------- Appreciation letters ----------

function readPurpose(fd: FormData) {
  const v = str(fd, "purpose");
  return (LETTER_PURPOSES as readonly string[]).includes(v) ? v : null;
}

/** Ask for one letter covering several finished events, for a CV, a scholarship or a university application. */
export async function requestCombinedLetter(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  if (me.isOwner) return fail("The Student Branch account does not request letters.");
  const branchId = idOf(fd, "branchId");
  if (!isInBranch(me, branchId)) return fail("Join the branch first.");
  const wanted = new Set(strList(fd, "eventIds"));
  // Checked against the person's own record, so nobody gets a letter for an event they were not on.
  const record = await getVolunteerRecord(me.id, branchId);
  const eventIds = record.past.filter((e) => wanted.has(e.event.id)).map((e) => e.event.id);
  if (eventIds.length < wanted.size) return fail("One of those events is not finished, or you were not on it. Reload the page and pick again.", { eventIds: "Pick again" });
  if (eventIds.length < 2) return fail("Pick at least two events. For a single one, ask from that event.", { eventIds: "Pick at least two" });
  const db = await getDb();
  const due = estimatedDelivery();
  const { yearStartMonth } = await loadBranch(branchId);
  // Two quick taps send this twice. Locking the person's own row makes the second wait and find the first.
  const sent = await db.transaction(async (tx) => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, me.id)).for("no key update");
    const [open] = await tx
      .select({ id: serviceLetterRequests.id })
      .from(serviceLetterRequests)
      .where(and(eq(serviceLetterRequests.branchId, branchId), eq(serviceLetterRequests.userId, me.id), isNull(serviceLetterRequests.eventId), inArray(serviceLetterRequests.status, ["pending", "in_progress"])))
      .limit(1);
    if (open) return false;
    await tx.insert(serviceLetterRequests).values({
      branchId,
      userId: me.id,
      eventId: null,
      year: yearStartOf(new Date(), yearStartMonth),
      neededBy: due,
      estimatedDelivery: due,
      eventIds,
      purpose: readPurpose(fd),
      note: str(fd, "note").slice(0, 600) || null,
    });
    return true;
  });
  if (!sent) return fail("Your last letter for several events is still being prepared.");
  await logActivity(db, { branchId, actorUserId: me.id, action: "letter.requested", entityType: "user", entityId: me.id, summary: `${fullName(me)} asked for a letter covering ${eventIds.length} events` });
  await notify(db, await branchExcomIds(db, branchId), { branchId, kind: "letter", title: `${fullName(me)} asked for a letter`, body: `For ${eventIds.length} events`, path: "/service-letters" }, me.id);
  revalidatePath("/", "layout");
  return succeed("Request sent. The SB ExCom will prepare your letter.");
}

/** Take back a request nobody has started on. */
export async function cancelLetterRequest(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const db = await getDb();
  const gone = await db
    .delete(serviceLetterRequests)
    .where(and(eq(serviceLetterRequests.id, idOf(fd, "requestId") || NO_ID), eq(serviceLetterRequests.userId, me.id), eq(serviceLetterRequests.status, "pending")))
    .returning({ id: serviceLetterRequests.id });
  if (!gone.length) return fail("The SB ExCom has already started on this letter.");
  revalidatePath("/", "layout");
  return succeed("Request cancelled.");
}

/** Ask the SB ExCom for an appreciation letter covering this one event. */
export async function requestServiceLetter(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  if (me.isOwner) return fail("The Student Branch account does not request letters.");
  const ev = await loadEvent(idOf(fd, "eventId"));
  if (!ev) return fail("Event not found.");
  if (!isInBranch(me, ev.branchId)) return fail("Join the branch first.");
  if (!DONE_EVENT_STATUSES.includes(ev.status)) return fail("Ask once the event is completed.");
  if (!(await findSeat(ev.id, me.id))) return fail("You were not on this event.");
  const note = str(fd, "note").slice(0, 600) || null;
  const purpose = readPurpose(fd);

  const db = await getDb();
  const mine = await db
    .select()
    .from(serviceLetterRequests)
    .where(and(eq(serviceLetterRequests.branchId, ev.branchId), eq(serviceLetterRequests.userId, me.id)));
  const blocking = mine.find((l) => l.status !== "rejected" && (l.eventId === ev.id || (l.eventId == null && (l.eventIds ?? []).includes(ev.id))));
  if (blocking) return fail("You already have a letter request for this event.");

  const now = new Date();
  const due = estimatedDelivery(now);
  const year = yearStartOf(ev.startsAt ?? now, (await loadBranch(ev.branchId)).yearStartMonth);
  const rejected = mine.find((l) => l.eventId === ev.id && l.status === "rejected");
  if (rejected) {
    await db
      .update(serviceLetterRequests)
      .set({ status: "pending", purpose, note, adminNote: null, neededBy: due, estimatedDelivery: due, year, eventIds: [ev.id], processedById: null, updatedAt: now })
      .where(eq(serviceLetterRequests.id, rejected.id));
  } else {
    const [asked] = await db
      .insert(serviceLetterRequests)
      .values({ branchId: ev.branchId, userId: me.id, eventId: ev.id, year, neededBy: due, estimatedDelivery: due, eventIds: [ev.id], purpose, note })
      .onConflictDoNothing()
      .returning({ id: serviceLetterRequests.id });
    if (!asked) return fail("You already have a letter request for this event.");
  }
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "letter.requested", entityType: "event", entityId: ev.id, summary: `${fullName(me)} asked for an appreciation letter for "${ev.title}"` });
  await notify(db, await branchExcomIds(db, ev.branchId), { branchId: ev.branchId, kind: "letter", title: `${fullName(me)} asked for a letter`, body: `For "${ev.title}"`, path: "/service-letters" }, me.id);
  revalidatePath("/", "layout");
  return succeed("Request sent. The SB ExCom will prepare your letter.");
}

/** SB ExCom moves a request through the queue and keeps an internal note. */
export async function updateServiceLetter(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const requestId = idOf(fd, "requestId");
  if (!requestId) return fail("Request not found.");
  const db = await getDb();
  const [row] = await db.select().from(serviceLetterRequests).where(eq(serviceLetterRequests.id, requestId)).limit(1);
  if (!row) return fail("This request is gone. The volunteer may have cancelled it.");
  if (!canManageBranch(me, row.branchId)) return fail("Only the SB ExCom handles appreciation letters.");
  const status = z.enum(serviceLetterStatusEnum.enumValues).safeParse(str(fd, "status"));
  if (!status.success) return fail("Unknown status.", { status: "Pick a status" });
  const hasNote = fd.has("adminNote");
  const adminNote = str(fd, "adminNote").slice(0, 1000) || null;
  if (status.data === "rejected" && !adminNote) return fail("Say why, so the volunteer knows.", { adminNote: "Needed when rejecting" });
  if (row.userId === me.id && (status.data === "ready" || status.data === "delivered") && row.status !== status.data) return fail("Someone else on the SB ExCom has to sign your own letter.");

  // Whoever made it ready signs the letter. Ticking it off as delivered, or fixing the note, must not
  // put another name and date on a letter the volunteer already has.
  const issued = row.status === "ready" || row.status === "delivered";
  const stays = issued && (status.data === "ready" || status.data === "delivered");
  await db
    .update(serviceLetterRequests)
    .set({ status: status.data, ...(hasNote ? { adminNote } : {}), ...(stays ? {} : { processedById: me.id, updatedAt: new Date() }) })
    .where(eq(serviceLetterRequests.id, row.id));
  if (status.data !== row.status) {
    const name = await personName(db, row.userId);
    await logActivity(db, { branchId: row.branchId, actorUserId: me.id, action: "letter.status", entityType: "user", entityId: row.userId, summary: `${name}'s appreciation letter: ${SERVICE_LETTER_STATUS_LABELS[status.data].toLowerCase()}` });
    const note = { branchId: row.branchId, kind: "letter" as const, path: "/service-letter" };
    if (status.data === "ready") await notify(db, [row.userId], { ...note, title: "Your appreciation letter is ready", body: "You can open and download it now." }, me.id);
    if (status.data === "rejected") await notify(db, [row.userId], { ...note, title: "Your letter request was not accepted", body: adminNote }, me.id);
  }
  revalidatePath("/", "layout");
  return succeed("Request updated.");
}

// ---------- Awards ----------

const awardSchema = z.object({
  userId: z.string().uuid("Pick a person"),
  title: z.string().min(3, "Name the award").max(80),
  caption: z.string().min(10, "Say what it is for").max(400),
  periodMonth: z.coerce.number().int().min(1).max(12).optional(),
  periodYear: z.coerce.number().int().min(2000).max(2100),
});

export async function giveAward(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  if (!branchId || !canManageBranch(me, branchId)) return fail("Only the SB ExCom gives awards.");
  const parsed = awardSchema.safeParse({
    userId: idOf(fd, "userId"),
    title: str(fd, "title"),
    caption: str(fd, "caption"),
    periodMonth: str(fd, "periodMonth") || undefined,
    periodYear: str(fd, "periodYear"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const a = parsed.data;
  const english = { title: needsEnglish(a.title), caption: needsEnglish(a.caption) };
  if (english.title) return fail(english.title, { title: english.title });
  if (english.caption) return fail(english.caption, { caption: english.caption });
  if (a.userId === me.id) return fail("Someone else on the ExCom has to give you an award.", { userId: "Pick someone else" });
  const db = await getDb();
  if (!(await inBranch(db, a.userId, branchId))) return fail("That person is not part of this branch.", { userId: "Pick again" });
  // One of the yearly awards people are nominated for has one winner a year, and giving it settles the nominations.
  const yearly = a.periodMonth ? undefined : categoryByTitle(a.title);
  const problem = await db.transaction(async (tx) => {
    await lockAwards(tx, branchId);
    const [same] = await tx
      .select({ id: awards.id })
      .from(awards)
      .where(and(eq(awards.branchId, branchId), eq(awards.userId, a.userId), sameTitle(a.title), eq(awards.periodYear, a.periodYear), a.periodMonth ? eq(awards.periodMonth, a.periodMonth) : isNull(awards.periodMonth)))
      .limit(1);
    if (same) return "They already have this award for that time.";
    const winner = yearly ? await yearWinner(tx, branchId, yearly.title, a.periodYear) : null;
    if (winner) return `This award already went to ${winner}. Remove that award first to change it.`;
    await tx.insert(awards).values({ branchId, userId: a.userId, title: yearly?.title ?? a.title, caption: a.caption, periodMonth: a.periodMonth ?? null, periodYear: a.periodYear, createdById: me.id });
    if (yearly) await settleNominations(tx, { branchId, category: yearly.key, year: a.periodYear }, a.userId);
    return null;
  });
  if (problem) return fail(problem);
  const name = await personName(db, a.userId);
  const period = awardPeriod(a.periodMonth ?? null, a.periodYear, (await loadBranch(branchId)).yearStartMonth);
  await logActivity(db, { branchId, actorUserId: me.id, action: "award.given", entityType: "user", entityId: a.userId, summary: `${name} named ${a.title} for ${period}` });
  await notify(db, [a.userId], { branchId, kind: "award", title: `You are ${a.title} for ${period}`, body: a.caption, path: "/awards" }, me.id);
  revalidatePath("/", "layout");
  return succeed(`${name} is ${a.title}.`);
}

export async function deleteAward(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const awardId = idOf(fd, "awardId");
  if (!awardId) return fail("Award not found.");
  const db = await getDb();
  const [row] = await db.select().from(awards).where(eq(awards.id, awardId)).limit(1);
  if (!row) return fail("This award was already removed.");
  if (!canManageBranch(me, row.branchId)) return fail("Only the SB ExCom can remove awards.");
  const yearly = row.periodMonth ? undefined : categoryByTitle(row.title);
  await db.transaction(async (tx) => {
    await lockAwards(tx, row.branchId);
    await tx.delete(awards).where(eq(awards.id, row.id));
    if (yearly) await reopenNominations(tx, { branchId: row.branchId, category: yearly.key, year: row.periodYear }, row.userId);
  });
  revalidatePath("/", "layout");
  return succeed("Award removed.");
}
