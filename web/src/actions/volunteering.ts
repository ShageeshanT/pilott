"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { awards, events, eventVolunteers, leadershipPollEnum, roleAssignments, serviceLetterMessages, serviceLetterRequests, serviceLetterStatusEnum, users, volunteerFeedback } from "@/db/schema";
import { findSeat, getVolunteerRecord } from "@/data/volunteering";
import { getCurrentUser } from "@/lib/auth";
import { fail, fromZod, str, strList, succeed, type ActionState } from "@/lib/action-state";
import { logActivity } from "@/lib/activity";
import { awardPeriod, DONE_EVENT_STATUSES, MAX_ACTIVE_OCS, OPEN_EVENT_STATUSES, SERVICE_LETTER_MIN_ADVANCE_DAYS, SERVICE_LETTER_STATUS_LABELS, SKILLS } from "@/lib/constants";
import { withChapters } from "@/lib/event-chapters";
import { canManageBranch, canManageEvent, isInBranch } from "@/lib/permissions";
import { estimatedDelivery, minNeededBy } from "@/lib/service-letter";
import { fullName } from "@/lib/utils";

const UUID = z.string().uuid();
const YOU_ARE_FULL = `You are already on ${MAX_ACTIVE_OCS} organizing committees. Finish or leave one first.`;
const theyAreFull = (name: string) => `${name} is already on ${MAX_ACTIVE_OCS} organizing committees.`;

async function loadEvent(eventId: string) {
  if (!UUID.safeParse(eventId).success) return null;
  const db = await getDb();
  const [row] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  return row ? withChapters(db, row) : null;
}

async function personName(userId: string) {
  const db = await getDb();
  const [u] = await db.select({ firstName: users.firstName, lastName: users.lastName }).from(users).where(eq(users.id, userId)).limit(1);
  return u ? fullName(u) : "Someone";
}

async function inBranch(userId: string, branchId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ id: roleAssignments.id })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.branchId, branchId)))
    .limit(1);
  return !!row;
}

async function slotsFull(userId: string, branchId: string) {
  return (await getVolunteerRecord(userId, branchId)).slots.full;
}

// ---------- Project registry: the volunteer's side ----------

/** A volunteer asks to join an event's OC. The organisers confirm it. */
export async function askToVolunteer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const ev = await loadEvent(str(fd, "eventId"));
  if (!ev) return fail("Event not found.");
  if (!isInBranch(me, ev.branchId)) return fail("Join the branch first.");
  if (me.isOwner) return fail("The Student Branch account does not take a seat on an OC.");
  if (!OPEN_EVENT_STATUSES.includes(ev.status)) return fail("This event is not taking volunteers.");
  if (await findSeat(ev.id, me.id)) return fail("You are already on this event.");
  const db = await getDb();
  const [existing] = await db
    .select({ status: eventVolunteers.status })
    .from(eventVolunteers)
    .where(and(eq(eventVolunteers.eventId, ev.id), eq(eventVolunteers.userId, me.id)))
    .limit(1);
  if (existing?.status === "invited") return fail("You already have an invitation for this event. Accept it instead.");
  if (existing) return succeed("Your request is already with the organisers.");
  if (await slotsFull(me.id, ev.branchId)) return fail(YOU_ARE_FULL);

  await db.insert(eventVolunteers).values({ branchId: ev.branchId, eventId: ev.id, userId: me.id, status: "requested", note: str(fd, "note").slice(0, 300) || null });
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "oc.requested", entityType: "event", entityId: ev.id, summary: `${fullName(me)} asked to volunteer for "${ev.title}"` });
  revalidatePath("/", "layout");
  return succeed("Request sent. The organisers will confirm your seat.");
}

/** Accept or decline an invitation from the organisers. */
export async function respondToInvite(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const ev = await loadEvent(str(fd, "eventId"));
  if (!ev) return fail("Event not found.");
  const accept = str(fd, "answer") === "accept";
  const db = await getDb();
  const mine = and(eq(eventVolunteers.eventId, ev.id), eq(eventVolunteers.userId, me.id));
  const [seat] = await db.select().from(eventVolunteers).where(mine).limit(1);
  if (!seat || seat.status !== "invited") return fail("There is no open invitation for you on this event.");

  if (!accept) {
    await db.delete(eventVolunteers).where(mine);
    revalidatePath("/", "layout");
    return succeed("Invitation declined.");
  }
  if (!OPEN_EVENT_STATUSES.includes(ev.status)) return fail("This event is no longer taking volunteers.");
  if (await slotsFull(me.id, ev.branchId)) return fail(YOU_ARE_FULL);
  await db.update(eventVolunteers).set({ status: "registered", updatedAt: new Date() }).where(mine);
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "oc.registered", entityType: "event", entityId: ev.id, summary: `${fullName(me)} joined the OC of "${ev.title}"` });
  revalidatePath("/", "layout");
  return succeed("You are on the OC. See you there.");
}

/** Take back a join request that has not been accepted yet. Leaving a registered seat needs a reason (askToLeaveOc). */
export async function withdrawFromEvent(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const ev = await loadEvent(str(fd, "eventId"));
  if (!ev) return fail("Event not found.");
  const db = await getDb();
  const mine = and(eq(eventVolunteers.eventId, ev.id), eq(eventVolunteers.userId, me.id));
  const [seat] = await db.select().from(eventVolunteers).where(mine).limit(1);
  if (!seat || seat.status === "invited") return fail("You are not registered for this event.");
  if (seat.status === "registered") return fail("Ask to leave with a reason. An officer has to approve it.");
  await db.delete(eventVolunteers).where(mine);
  revalidatePath("/", "layout");
  return succeed("Request withdrawn.");
}

const leaveSchema = z.object({
  reason: z.string().min(10, "Say why, in a sentence or two").max(400, "Keep it under 400 characters"),
});

/** A registered volunteer asks to leave. They stay on the OC until an officer accepts. */
export async function askToLeaveOc(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const ev = await loadEvent(str(fd, "eventId"));
  if (!ev) return fail("Event not found.");
  const parsed = leaveSchema.safeParse({ reason: str(fd, "reason") });
  if (!parsed.success) return fromZod(parsed.error);
  if (DONE_EVENT_STATUSES.includes(ev.status)) return fail("This event is over, so it stays on your record.");
  const db = await getDb();
  const mine = and(eq(eventVolunteers.eventId, ev.id), eq(eventVolunteers.userId, me.id));
  const [seat] = await db.select().from(eventVolunteers).where(mine).limit(1);
  if (!seat || seat.status !== "registered") return fail("You are not on this OC.");
  if (seat.leaveReason) return succeed("Your leave request is already with the officers.");
  await db.update(eventVolunteers).set({ leaveReason: parsed.data.reason, updatedAt: new Date() }).where(eq(eventVolunteers.id, seat.id));
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "oc.leave_asked", entityType: "event", entityId: ev.id, summary: `${fullName(me)} asked to leave the OC of "${ev.title}"` });
  revalidatePath("/", "layout");
  return succeed("Request sent. You stay on the OC until an officer approves it.");
}

/** Officer accepts a leave request (removes them) or declines it (they stay). */
export async function reviewLeaveRequest(fd: FormData): Promise<ActionState> {
  const ctx = await loadManagedSeat(str(fd, "seatId"));
  if ("error" in ctx) return ctx.error!;
  const { me, db, seat, ev } = ctx;
  if (seat.status !== "registered" || !seat.leaveReason) return fail("There is no leave request to review.");
  const name = await personName(seat.userId);
  if (str(fd, "answer") !== "accept") {
    await db.update(eventVolunteers).set({ leaveReason: null, updatedAt: new Date() }).where(eq(eventVolunteers.id, seat.id));
    revalidatePath("/", "layout");
    return succeed(`${name} stays on the OC.`);
  }
  await db.delete(eventVolunteers).where(eq(eventVolunteers.id, seat.id));
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "oc.leave_accepted", entityType: "event", entityId: ev.id, summary: `${name} left the OC of "${ev.title}"` });
  revalidatePath("/", "layout");
  return succeed(`${name} has been removed from the OC.`);
}

// ---------- Project registry: the organisers' side ----------

/** Invite someone to the OC (they confirm), or add them straight away. */
export async function inviteVolunteer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const ev = await loadEvent(str(fd, "eventId"));
  if (!ev) return fail("Event not found.");
  if (!canManageEvent(me, ev)) return fail("Only the people running this event can add volunteers.");
  if (ev.status === "cancelled") return fail("This event was cancelled.");
  const userId = str(fd, "userId");
  if (!UUID.safeParse(userId).success) return fail("Pick a person.", { userId: "Required" });
  if (!(await inBranch(userId, ev.branchId))) return fail("That person is not part of this branch yet.");
  const role = str(fd, "role").slice(0, 60) || "OC Member";
  // Nobody can accept an invitation to an event that is already over, so that is always a straight add.
  const direct = str(fd, "mode") === "add" || DONE_EVENT_STATUSES.includes(ev.status);
  const db = await getDb();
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
  if (joins && OPEN_EVENT_STATUSES.includes(ev.status) && (await slotsFull(userId, ev.branchId))) return fail(theyAreFull(name));
  const status = joins ? "registered" : "invited";
  await db
    .insert(eventVolunteers)
    .values({ branchId: ev.branchId, eventId: ev.id, userId, role, status, invitedById: me.id })
    .onConflictDoUpdate({ target: [eventVolunteers.eventId, eventVolunteers.userId], set: { role, status, invitedById: me.id, updatedAt: new Date() } });
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: joins ? "oc.added" : "oc.invited", entityType: "event", entityId: ev.id, summary: `${name} ${joins ? "added to" : "invited to"} the OC of "${ev.title}" as ${role}` });
  revalidatePath("/", "layout");
  return succeed(joins ? `${name} is on the OC.` : `${name} invited. They confirm from their project registry.`);
}

async function loadManagedSeat(seatId: string) {
  const me = await getCurrentUser();
  if (!me) return { error: fail("Sign in first.") };
  if (!UUID.safeParse(seatId).success) return { error: fail("Not found.") };
  const db = await getDb();
  const [seat] = await db.select().from(eventVolunteers).where(eq(eventVolunteers.id, seatId)).limit(1);
  const ev = seat ? await loadEvent(seat.eventId) : null;
  if (!seat || !ev) return { error: fail("Not found.") };
  if (!canManageEvent(me, ev)) return { error: fail("Not allowed.") };
  return { me, db, seat, ev };
}

/** Accept or decline a volunteer who asked to join. */
export async function reviewJoinRequest(fd: FormData): Promise<ActionState> {
  const ctx = await loadManagedSeat(str(fd, "seatId"));
  if ("error" in ctx) return ctx.error!;
  const { me, db, seat, ev } = ctx;
  if (seat.status !== "requested") return fail("This request was already handled.");
  const name = await personName(seat.userId);
  if (str(fd, "answer") !== "accept") {
    await db.delete(eventVolunteers).where(eq(eventVolunteers.id, seat.id));
    revalidatePath("/", "layout");
    return succeed(`${name}'s request declined.`);
  }
  if (await slotsFull(seat.userId, ev.branchId)) return fail(theyAreFull(name));
  const role = str(fd, "role").slice(0, 60) || seat.role;
  await db.update(eventVolunteers).set({ status: "registered", role, invitedById: me.id, updatedAt: new Date() }).where(eq(eventVolunteers.id, seat.id));
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "oc.accepted", entityType: "event", entityId: ev.id, summary: `${name} joined the OC of "${ev.title}"` });
  revalidatePath("/", "layout");
  return succeed(`${name} is on the OC.`);
}

/** Take someone off the OC, or cancel an invitation that was not answered. */
export async function removeVolunteer(fd: FormData): Promise<ActionState> {
  const ctx = await loadManagedSeat(str(fd, "seatId"));
  if ("error" in ctx) return ctx.error!;
  const { me, db, seat, ev } = ctx;
  const name = await personName(seat.userId);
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
  if (!me) return fail("Sign in first.");
  const ev = await loadEvent(str(fd, "eventId"));
  if (!ev) return fail("Event not found.");
  if (!DONE_EVENT_STATUSES.includes(ev.status)) return fail("Feedback opens once the event is marked completed.");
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
  await db
    .insert(volunteerFeedback)
    .values({ branchId: ev.branchId, eventId: ev.id, userId: me.id, ...values })
    .onConflictDoUpdate({ target: [volunteerFeedback.eventId, volunteerFeedback.userId], set: { ...values, updatedAt: new Date() } });
  if (!existing) {
    await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "feedback.submitted", entityType: "event", entityId: ev.id, summary: `${fullName(me)} shared feedback on "${ev.title}"` });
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

/** The people running the event confirm a volunteer's feedback and add a recommendation. Never their own. */
export async function verifyFeedback(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const feedbackId = str(fd, "feedbackId");
  if (!UUID.safeParse(feedbackId).success) return fail("Feedback not found.");
  const db = await getDb();
  const [row] = await db.select().from(volunteerFeedback).where(eq(volunteerFeedback.id, feedbackId)).limit(1);
  const ev = row ? await loadEvent(row.eventId) : null;
  if (!row || !ev) return fail("Feedback not found.");
  if (!canManageEvent(me, ev)) return fail("Only the people running this event can verify feedback.");
  if (row.userId === me.id) return fail("Someone else on the committee has to verify your own feedback.");
  const parsed = verifySchema.safeParse({
    excomComment: str(fd, "excomComment"),
    performanceRating: str(fd, "performanceRating"),
    leadershipPoll: str(fd, "leadershipPoll"),
    hours: str(fd, "hours"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const v = parsed.data;
  await db
    .update(volunteerFeedback)
    .set({ status: "verified", excomComment: v.excomComment, performanceRating: v.performanceRating, leadershipPoll: v.leadershipPoll, hours: v.hours, verifiedById: me.id, verifiedAt: new Date(), updatedAt: new Date() })
    .where(eq(volunteerFeedback.id, row.id));
  const name = await personName(row.userId);
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "feedback.verified", entityType: "event", entityId: ev.id, summary: `${name}'s work on "${ev.title}" was verified (${v.hours} h)` });
  revalidatePath("/", "layout");
  return succeed(`Verified. It now shows on ${name}'s record.`);
}

// ---------- Service letters ----------

const letterSchema = z.object({
  neededBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  eventIds: z.array(z.string().uuid()).min(1, "Pick at least one experience").max(60),
  note: z.string().max(600).optional().or(z.literal("")),
});

export async function requestServiceLetter(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const branchId = str(fd, "branchId");
  if (!UUID.safeParse(branchId).success || !isInBranch(me, branchId)) return fail("Join the branch first.");
  const parsed = letterSchema.safeParse({ neededBy: str(fd, "neededBy"), eventIds: strList(fd, "eventIds"), note: str(fd, "note") });
  if (!parsed.success) return fromZod(parsed.error);
  const r = parsed.data;
  const now = new Date();
  if (r.neededBy < minNeededBy(now)) return fail(`Ask at least ${SERVICE_LETTER_MIN_ADVANCE_DAYS} days ahead.`, { neededBy: "Choose a later date" });

  // Only events that are over, and that this person was on, can go on a letter.
  const record = await getVolunteerRecord(me.id, branchId);
  const mine = new Set(record.past.map((e) => e.event.id));
  const eventIds = [...new Set(r.eventIds)];
  if (!eventIds.every((id) => mine.has(id))) return fail("One of those experiences is not on your record, or is not finished yet.", { eventIds: "Pick again" });

  const db = await getDb();
  const year = now.getFullYear();
  const inserted = await db
    .insert(serviceLetterRequests)
    .values({ branchId, userId: me.id, year, neededBy: r.neededBy, estimatedDelivery: estimatedDelivery(now), eventIds, note: r.note || null })
    .onConflictDoNothing()
    .returning({ id: serviceLetterRequests.id });
  if (!inserted.length) return fail("You have already asked for a service letter this year.");
  await logActivity(db, { branchId, actorUserId: me.id, action: "letter.requested", entityType: "user", entityId: me.id, summary: `${fullName(me)} asked for a service letter` });
  revalidatePath("/", "layout");
  return succeed("Request sent. The ExCom will prepare your letter.");
}

/** SB ExCom moves a request through the queue and keeps an internal note. */
export async function updateServiceLetter(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const requestId = str(fd, "requestId");
  if (!UUID.safeParse(requestId).success) return fail("Request not found.");
  const db = await getDb();
  const [row] = await db.select().from(serviceLetterRequests).where(eq(serviceLetterRequests.id, requestId)).limit(1);
  if (!row) return fail("Request not found.");
  if (!canManageBranch(me, row.branchId)) return fail("Only the SB ExCom handles service letters.");
  const status = z.enum(serviceLetterStatusEnum.enumValues).safeParse(str(fd, "status"));
  if (!status.success) return fail("Unknown status.", { status: "Pick a status" });
  const adminNote = str(fd, "adminNote").slice(0, 1000) || null;
  if (status.data === "rejected" && !adminNote) return fail("Say why, so the volunteer knows.", { adminNote: "Needed when rejecting" });

  await db.update(serviceLetterRequests).set({ status: status.data, adminNote, processedById: me.id, updatedAt: new Date() }).where(eq(serviceLetterRequests.id, row.id));
  if (status.data !== row.status) {
    const name = await personName(row.userId);
    await logActivity(db, { branchId: row.branchId, actorUserId: me.id, action: "letter.status", entityType: "user", entityId: row.userId, summary: `${name}'s service letter: ${SERVICE_LETTER_STATUS_LABELS[status.data].toLowerCase()}` });
  }
  revalidatePath("/", "layout");
  return succeed("Request updated.");
}

const letterMessageSchema = z.object({
  body: z.string().trim().min(8, "Write a bit more so they know what to look at").max(2000),
  kind: z.enum(["appeal", "comment", "reply"]),
});

/** Volunteer: appeal or comment. ExCom: reply. Re-issue is a separate action. */
export async function postLetterMessage(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const requestId = str(fd, "requestId");
  if (!UUID.safeParse(requestId).success) return fail("Request not found.");
  const parsed = letterMessageSchema.safeParse({ body: str(fd, "body"), kind: str(fd, "kind") || "comment" });
  if (!parsed.success) return fromZod(parsed.error);
  const db = await getDb();
  const [row] = await db.select().from(serviceLetterRequests).where(eq(serviceLetterRequests.id, requestId)).limit(1);
  if (!row) return fail("Request not found.");
  const asExcom = canManageBranch(me, row.branchId);
  const asOwner = row.userId === me.id;
  if (!asExcom && !asOwner) return fail("Not allowed.");
  const kind = parsed.data.kind;
  if (kind === "reply" && !asExcom) return fail("The ExCom sends the reply.");
  if ((kind === "appeal" || kind === "comment") && !asOwner) return fail("Use Reply from here.");

  await db.insert(serviceLetterMessages).values({ requestId: row.id, authorUserId: me.id, kind, body: parsed.data.body });
  if (kind === "appeal" || kind === "comment") {
    await db.update(serviceLetterRequests).set({ appealOpen: true, updatedAt: new Date() }).where(eq(serviceLetterRequests.id, row.id));
  } else if (kind === "reply" && fd.get("closeAppeal") === "on") {
    await db.update(serviceLetterRequests).set({ appealOpen: false, updatedAt: new Date() }).where(eq(serviceLetterRequests.id, row.id));
  }
  const name = await personName(row.userId);
  await logActivity(db, {
    branchId: row.branchId,
    actorUserId: me.id,
    action: kind === "reply" ? "letter.reply" : "letter.appeal",
    entityType: "user",
    entityId: row.userId,
    summary: kind === "reply" ? `ExCom replied on ${name}'s service letter` : `${name} ${kind === "appeal" ? "appealed" : "commented on"} their service letter`,
  });
  revalidatePath("/", "layout");
  return succeed(kind === "reply" ? "Reply sent." : kind === "appeal" ? "Appeal sent. The ExCom will review it." : "Comment sent.");
}

/** SB ExCom prepares the letter again after an appeal (PDF is generated from current verified hours). */
export async function reissueServiceLetter(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const requestId = str(fd, "requestId");
  if (!UUID.safeParse(requestId).success) return fail("Request not found.");
  const note = str(fd, "body").trim().slice(0, 2000);
  const db = await getDb();
  const [row] = await db.select().from(serviceLetterRequests).where(eq(serviceLetterRequests.id, requestId)).limit(1);
  if (!row) return fail("Request not found.");
  if (!canManageBranch(me, row.branchId)) return fail("Only the SB ExCom can re-issue a letter.");
  await db
    .update(serviceLetterRequests)
    .set({ status: "ready", appealOpen: false, processedById: me.id, updatedAt: new Date() })
    .where(eq(serviceLetterRequests.id, row.id));
  await db.insert(serviceLetterMessages).values({
    requestId: row.id,
    authorUserId: me.id,
    kind: "reissue",
    body: note || "The letter was prepared again. Download the new PDF.",
  });
  const name = await personName(row.userId);
  await logActivity(db, { branchId: row.branchId, actorUserId: me.id, action: "letter.reissued", entityType: "user", entityId: row.userId, summary: `${name}'s service letter was re-issued` });
  revalidatePath("/", "layout");
  return succeed("Letter re-issued. They can download the updated PDF.");
}

/** Close an appeal after a reply, without changing the letter. */
export async function closeLetterAppeal(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const requestId = str(fd, "requestId");
  if (!UUID.safeParse(requestId).success) return fail("Request not found.");
  const db = await getDb();
  const [row] = await db.select().from(serviceLetterRequests).where(eq(serviceLetterRequests.id, requestId)).limit(1);
  if (!row) return fail("Request not found.");
  if (!canManageBranch(me, row.branchId)) return fail("Only the SB ExCom can close an appeal.");
  await db.update(serviceLetterRequests).set({ appealOpen: false, updatedAt: new Date() }).where(eq(serviceLetterRequests.id, row.id));
  revalidatePath("/", "layout");
  return succeed("Appeal closed.");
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
  if (!me) return fail("Sign in first.");
  const branchId = str(fd, "branchId");
  if (!UUID.safeParse(branchId).success || !canManageBranch(me, branchId)) return fail("Only the SB ExCom gives awards.");
  const parsed = awardSchema.safeParse({
    userId: str(fd, "userId"),
    title: str(fd, "title"),
    caption: str(fd, "caption"),
    periodMonth: str(fd, "periodMonth") || undefined,
    periodYear: str(fd, "periodYear"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const a = parsed.data;
  if (!(await inBranch(a.userId, branchId))) return fail("That person is not part of this branch.", { userId: "Pick again" });

  const db = await getDb();
  await db.insert(awards).values({ branchId, userId: a.userId, title: a.title, caption: a.caption, periodMonth: a.periodMonth ?? null, periodYear: a.periodYear, createdById: me.id });
  const name = await personName(a.userId);
  await logActivity(db, { branchId, actorUserId: me.id, action: "award.given", entityType: "user", entityId: a.userId, summary: `${name} named ${a.title} for ${awardPeriod(a.periodMonth ?? null, a.periodYear)}` });
  revalidatePath("/", "layout");
  return succeed(`${name} is ${a.title}.`);
}

export async function deleteAward(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const awardId = str(fd, "awardId");
  if (!UUID.safeParse(awardId).success) return fail("Award not found.");
  const db = await getDb();
  const [row] = await db.select().from(awards).where(eq(awards.id, awardId)).limit(1);
  if (!row) return fail("Award not found.");
  if (!canManageBranch(me, row.branchId)) return fail("Only the SB ExCom can remove awards.");
  await db.delete(awards).where(eq(awards.id, row.id));
  revalidatePath("/", "layout");
  return succeed("Award removed.");
}
