"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { events, eventStatusEnum, eventTypeEnum, eventVolunteers, teams, type Event, type EventStatus, type RoleNeeded } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, fromZod, idOf, SIGNED_OUT, str, succeed, type ActionState } from "@/lib/action-state";
import { readAmount } from "@/lib/amount";
import { readChairNames } from "@/lib/chair-names";
import { DONE_EVENT_STATUSES, EVENT_STATUS_LABELS } from "@/lib/constants";
import { branchMayCreateEvents } from "@/lib/billing";
import { canApproveEvent, canManageEvent, canPropose } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { branchChapterIds, setEventChapters, withChapters } from "@/lib/event-chapters";
import { clearEventSeats, setEventChair } from "@/lib/event-committee";
import { eventValues, keepOthers, mergeNote, roleRows } from "@/lib/form-values";
import { inBranch } from "@/lib/membership";
import { eventApproverIds, eventPeopleIds, notify } from "@/lib/notify";
import { dayKey, parseSriLanka } from "@/lib/time";
import { formatDate, formatWhen } from "@/lib/utils";

const CLOSED = "This event is closed. The SB ExCom can reopen it.";

/** An event cannot be over before the day it starts. Hours and letters follow from it, so a wrong date is fixed first. */
function notYet(ev: { title: string; startsAt: Date | null }) {
  if (!ev.startsAt || dayKey(ev.startsAt) <= dayKey()) return null;
  return `"${ev.title}" is on ${formatDate(ev.startsAt, "d MMMM yyyy")}, so it can't be over yet. If it already happened, edit the event and correct its date first.`;
}

/**
 * Where each status can go next, the same moves the status bar offers. Without this a tab left open
 * since yesterday could bring back an event that was cancelled in the meantime.
 */
const NEXT_STATUS: Record<EventStatus, EventStatus[]> = {
  proposed: ["approved", "cancelled"],
  approved: ["planning", "scheduled", "cancelled"],
  planning: ["scheduled", "completed", "cancelled"],
  scheduled: ["completed", "cancelled"],
  completed: ["reported"],
  reported: [],
  cancelled: ["proposed"],
};

const eventSchema = z.object({
  title: z.string().min(3, "Give the event a title").max(160, "Keep the title under 160 characters"),
  type: z.enum(eventTypeEnum.enumValues),
  // One chapter, several for a collab, or none for a branch-wide event.
  chapterIds: z.array(z.string().uuid()).max(20),
  description: z.string().max(4000, "Keep it under 4000 characters").optional().or(z.literal("")),
  startsAt: z.string().optional().or(z.literal("")),
  endsAt: z.string().optional().or(z.literal("")),
  venue: z.string().max(200, "Keep it under 200 characters").optional().or(z.literal("")),
  isOnline: z.boolean(),
  // Ten digits before the point is all the column holds.
  budgetEstimate: z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount like 25000 or 25000.50").optional().or(z.literal("")),
  leadUserId: z.string().uuid().optional().or(z.literal("")),
  chairNames: z.string().max(200, "Keep it under 200 characters").optional().or(z.literal("")),
  joinBy: z.string().optional().or(z.literal("")),
  estimatedHours: z.coerce.number({ error: "Enter a whole number" }).int("Whole hours").min(1, "At least 1 hour").max(500, "Up to 500 hours").optional(),
  albumUrl: z.string().url("Enter a full link, starting with https://").regex(/^https?:\/\//i, "Enter a full link, starting with https://").max(500, "That link is too long").optional().or(z.literal("")),
});

/** The "Volunteers needed" rows of the form: a job and how many people. Rows left blank are ignored. */
function readRoles(fd: FormData): RoleNeeded[] | null {
  const names = fd.getAll("roleName").map((v) => String(v).trim());
  const slots = fd.getAll("roleSlots").map((v) => Number(String(v).trim() || "1"));
  const out: RoleNeeded[] = [];
  for (const [i, role] of names.entries()) {
    if (!role) continue;
    const n = slots[i] ?? 1;
    if (role.length > 60 || !Number.isInteger(n) || n < 1 || n > 200) return null;
    if (out.some((r) => r.role.toLowerCase() === role.toLowerCase())) return null;
    out.push({ role, slots: n });
  }
  return out.length > 12 ? null : out;
}

/** The names people know the form's fields by, for the note after two people saved at once. */
const FIELD_NAMES: Record<string, string> = {
  chapterIds: "chapters",
  startsAt: "start",
  endsAt: "end",
  isOnline: "online switch",
  budgetEstimate: "budget",
  leadUserId: "Chair",
  chairNames: "chairs without an account",
  joinBy: "last day to join",
  estimatedHours: "hours per volunteer",
  albumUrl: "photo album",
  roles: "volunteers needed",
};

/** Brings in what someone else saved while this form was open, before any of it is read. */
function mergeEvent(fd: FormData, ev: Event, chapterIds: string[]) {
  // Sent empty when the Chair has left the branch and is not in the list: nothing was picked.
  if (!str(fd, "leadUserId")) fd.set("leadUserId", ev.leadUserId ?? "");
  const slots = fd.getAll("roleSlots").map(String);
  fd.set("roles", roleRows(fd.getAll("roleName").map((name, i) => [String(name), slots[i] ?? ""])));
  const merged = keepOthers(fd, eventValues(ev, chapterIds));
  if (merged.kept.includes("roles")) {
    for (const key of ["roleName", "roleSlots", "roleWas"]) fd.delete(key);
    for (const r of ev.rolesNeeded) {
      fd.append("roleName", r.role);
      fd.append("roleSlots", String(r.slots));
      fd.append("roleWas", r.role);
    }
  }
  return merged;
}

/** Jobs that got another name, old to new. Two jobs may even have swapped names. */
function renamedJobs(fd: FormData, before: RoleNeeded[]) {
  const names = fd.getAll("roleName").map((v) => String(v).trim());
  const out = new Map<string, string>();
  for (const [i, v] of fd.getAll("roleWas").entries()) {
    const was = before.find((r) => r.role === String(v))?.role;
    if (was && names[i] && names[i] !== was) out.set(was.toLowerCase(), names[i]);
  }
  return out;
}

function readEvent(fd: FormData) {
  return eventSchema.safeParse({
    title: str(fd, "title"),
    type: str(fd, "type") || "technical_session",
    chapterIds: fd.getAll("chapterIds").map(String).filter(Boolean),
    description: str(fd, "description"),
    startsAt: str(fd, "startsAt"),
    endsAt: str(fd, "endsAt"),
    venue: str(fd, "venue"),
    isOnline: fd.get("isOnline") === "on",
    budgetEstimate: readAmount(str(fd, "budgetEstimate")),
    leadUserId: idOf(fd, "leadUserId"),
    chairNames: str(fd, "chairNames"),
    joinBy: str(fd, "joinBy"),
    estimatedHours: str(fd, "estimatedHours") || undefined,
    albumUrl: str(fd, "albumUrl"),
  });
}

/** The parts of the form that need more than a type check, shared by create and update. */
function readDetails(fd: FormData, e: z.infer<typeof eventSchema>) {
  const startsAt = parseSriLanka(e.startsAt);
  const endsAt = parseSriLanka(e.endsAt);
  if (e.startsAt && !startsAt) return { error: fail("Check the start date.", { startsAt: "Not a real date" }) };
  if (e.endsAt && !endsAt) return { error: fail("Check the end date.", { endsAt: "Not a real date" }) };
  if (startsAt && endsAt && endsAt < startsAt) return { error: fail("End must be after start.", { endsAt: "Before start" }) };
  const joinBy = parseSriLanka(e.joinBy);
  if (e.joinBy && !joinBy) return { error: fail("Check the last day to join.", { joinBy: "Not a real date" }) };
  const lastDay = endsAt ?? startsAt;
  if (joinBy && lastDay && joinBy > lastDay) return { error: fail("People can't join after the event is over.", { joinBy: "After the event" }) };
  const rolesNeeded = readRoles(fd);
  if (!rolesNeeded) return { error: fail("Check the volunteers needed.", { rolesNeeded: "Up to 12 different jobs, 1 to 200 people each" }) };
  return { startsAt, endsAt, joinBy: joinBy ? formatDate(joinBy, "yyyy-MM-dd") : null, rolesNeeded };
}

export async function createEvent(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  const branchSlug = str(fd, "branchSlug");
  if (!canPropose(me, branchId)) return fail("Join the branch first to propose events.");
  if (!(await branchMayCreateEvents(branchId, me.isOwner))) return fail("This branch needs an active Pilott subscription before new events can be proposed.");
  const parsed = readEvent(fd);
  if (!parsed.success) return fromZod(parsed.error);
  const e = parsed.data;
  const details = readDetails(fd, e);
  if ("error" in details) return details.error!;

  const db = await getDb();
  if (e.leadUserId && e.leadUserId !== me.id && !(await inBranch(db, e.leadUserId, branchId))) return fail("The Chair has to be someone in this branch.", { leadUserId: "Pick again" });
  const chapterIds = await branchChapterIds(db, branchId, e.chapterIds);
  if (chapterIds.length !== new Set(e.chapterIds).size) return fail("One of those chapters was not found.", { chapterIds: "Pick again" });
  const chapterId = chapterIds[0] ?? null;
  const approveNow = fd.get("approveNow") === "on" && canApproveEvent(me, { branchId, chapterId, chapterIds });

  const [event] = await db
    .insert(events)
    .values({
      branchId,
      chapterId,
      title: e.title,
      type: e.type,
      status: approveNow ? "approved" : "proposed",
      description: e.description || null,
      ...details,
      venue: e.venue || null,
      isOnline: e.isOnline,
      budgetEstimate: e.budgetEstimate || null,
      estimatedHours: e.estimatedHours ?? null,
      albumUrl: e.albumUrl || null,
      leadUserId: e.leadUserId || me.id,
      createdById: me.id,
    })
    .returning();

  await setEventChapters(db, event.id, chapterIds);
  // The Chair is the first seat on the organizing committee; the committee adds Vice Chairs and teams later.
  await setEventChair(db, event.id, event.leadUserId!, me.id);

  await logActivity(db, { branchId, actorUserId: me.id, action: "event.created", entityType: "event", entityId: event.id, summary: `Event "${event.title}" ${approveNow ? "created and approved" : "proposed"}` });
  const path = `/events/${event.id}`;
  if (!approveNow) await notify(db, await eventApproverIds(db, event), { branchId, kind: "event", title: `"${event.title}" is waiting for approval`, path }, me.id);
  if (event.leadUserId !== me.id) await notify(db, [event.leadUserId], { branchId, kind: "role", title: `You are the Chair of "${event.title}"`, path }, me.id);
  revalidatePath("/", "layout");
  redirect(`/b/${branchSlug}/events/${event.id}`);
}

export async function updateEvent(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const eventId = idOf(fd, "eventId");
  const db = await getDb();
  const [ev] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) return fail("Event not found.");
  const before = await withChapters(db, ev);
  if (!canManageEvent(me, before)) return fail("Not allowed.");
  if (ev.closedAt) return fail(CLOSED);
  const merged = mergeEvent(fd, ev, before.chapterIds);
  const parsed = readEvent(fd);
  if (!parsed.success) return fromZod(parsed.error);
  const e = parsed.data;
  const details = readDetails(fd, e);
  if ("error" in details) return details.error!;
  if (DONE_EVENT_STATUSES.includes(ev.status) && notYet({ title: e.title, startsAt: details.startsAt })) return fail("This event is over, so it can't be moved to a day that is still to come.", { startsAt: "Still to come" });
  if (e.leadUserId && e.leadUserId !== ev.leadUserId && !(await inBranch(db, e.leadUserId, ev.branchId))) return fail("The Chair has to be someone in this branch.", { leadUserId: "Pick again" });
  const chapterIds = await branchChapterIds(db, ev.branchId, e.chapterIds);
  if (chapterIds.length !== new Set(e.chapterIds).size) return fail("One of those chapters was not found.", { chapterIds: "Pick again" });
  const leadUserId = e.leadUserId || ev.leadUserId;

  await db
    .update(events)
    .set({
      title: e.title,
      type: e.type,
      description: e.description || null,
      ...details,
      venue: e.venue || null,
      isOnline: e.isOnline,
      budgetEstimate: e.budgetEstimate || null,
      estimatedHours: e.estimatedHours ?? null,
      albumUrl: e.albumUrl || null,
      leadUserId,
      // A form that was opened before this field existed does not send it.
      ...(fd.has("chairNames") ? { chairNames: readChairNames(e.chairNames ?? "") } : {}),
      updatedAt: new Date(),
    })
    .where(eq(events.id, eventId));

  // Volunteers hold their job by name, so a renamed job takes its people with it.
  const renamed = renamedJobs(fd, ev.rolesNeeded);
  if (renamed.size) {
    const people = await db.select({ id: eventVolunteers.id, role: eventVolunteers.role }).from(eventVolunteers).where(eq(eventVolunteers.eventId, eventId));
    for (const p of people) {
      const role = renamed.get(p.role.trim().toLowerCase());
      if (role) await db.update(eventVolunteers).set({ role, updatedAt: new Date() }).where(eq(eventVolunteers.id, p.id));
    }
  }

  // Also moves the event's teams under its first chapter, so that chapter's ExCom keeps access to them.
  await setEventChapters(db, eventId, chapterIds);
  if (leadUserId && leadUserId !== ev.leadUserId) {
    await setEventChair(db, eventId, leadUserId, me.id);
    await notify(db, [leadUserId], { branchId: ev.branchId, kind: "role", title: `You are the Chair of "${e.title}"`, path: `/events/${eventId}` }, me.id);
  }
  // Anyone who planned around the old time or place hears about the new one.
  const moved = ev.startsAt?.getTime() !== details.startsAt?.getTime() || (ev.venue ?? "") !== (e.venue ?? "");
  if (moved && details.startsAt && ["approved", "planning", "scheduled"].includes(ev.status)) {
    const when = formatWhen(details.startsAt, "EEE d MMM");
    await notify(db, await eventPeopleIds(db, eventId), { branchId: ev.branchId, kind: "event", title: `"${e.title}" changed`, body: e.venue ? `Now ${when}, ${e.venue}` : `Now ${when}`, path: `/events/${eventId}` }, me.id);
  }
  revalidatePath("/", "layout");
  return succeed(["Event updated.", mergeNote(merged, FIELD_NAMES)].filter(Boolean).join(" "));
}

/** Goes to everyone who worked on an event the moment it is marked as over, whoever marked it. */
function feedbackNote(ev: { id: string; branchId: string; title: string }) {
  return { branchId: ev.branchId, kind: "feedback" as const, title: `How did "${ev.title}" go?`, body: "Add your hours and what you did, so it counts on your record.", path: `/volunteer/feedback/${ev.id}` };
}

export async function setEventStatus(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const eventId = idOf(fd, "eventId");
  const status = str(fd, "status");
  if (!(eventStatusEnum.enumValues as string[]).includes(status)) return fail("Unknown status.");
  const next = status as EventStatus;
  const db = await getDb();
  const [row] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!row) return fail("Event not found.");
  const ev = await withChapters(db, row);

  const needsApprover = next === "approved" || next === "cancelled" || (ev.status === "proposed" && next !== "proposed");
  if (needsApprover ? !canApproveEvent(me, ev) : !canManageEvent(me, ev)) return fail("Not allowed.");
  if (ev.closedAt) return fail(CLOSED);
  if (next === ev.status) return fail(`This event is already ${EVENT_STATUS_LABELS[next].toLowerCase()}.`);
  if (!NEXT_STATUS[ev.status].includes(next)) return fail(`This event is now ${EVENT_STATUS_LABELS[ev.status].toLowerCase()}. Reload the page to see what you can do next.`);
  if (next === "reported" && !ev.reportSubmittedAt) return fail("Submit the post-event report first.");
  const early = next === "completed" ? notYet(row) : null;
  if (early) return fail(early);

  await db.update(events).set({ status: next, updatedAt: new Date() }).where(eq(events.id, eventId));
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "event.status", entityType: "event", entityId: ev.id, summary: `"${ev.title}" moved to ${EVENT_STATUS_LABELS[next]}` });
  const note = { branchId: ev.branchId, kind: "event" as const, path: `/events/${ev.id}` };
  if (next === "approved" && ev.status === "proposed") await notify(db, [ev.leadUserId, ev.createdById], { ...note, title: `"${ev.title}" was approved`, body: "You can set up its teams and volunteers now." }, me.id);
  else if (next === "cancelled") await notify(db, [...(await eventPeopleIds(db, ev.id)), ev.createdById], { ...note, title: `"${ev.title}" was cancelled` }, me.id);
  else if (next === "completed" && ev.status !== "reported") await notify(db, await eventPeopleIds(db, ev.id), feedbackNote(ev));
  revalidatePath("/", "layout");
  return succeed(`Event is now ${EVENT_STATUS_LABELS[next].toLowerCase()}.`);
}

const headcount = z.coerce.number({ error: "Enter a number, 0 is fine" }).int("Enter a whole number").min(0, "Enter 0 or more").max(100000, "That is more than 100,000 people");

const reportSchema = z.object({
  attendeeCount: headcount,
  guestCount: headcount.optional(),
  budgetActual: z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount like 25000 or 25000.50").optional().or(z.literal("")),
  reportNotes: z.string().max(6000, "Keep it under 6000 characters").optional().or(z.literal("")),
});

export async function submitReport(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const eventId = idOf(fd, "eventId");
  const db = await getDb();
  const [ev] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) return fail("Event not found.");
  if (!canManageEvent(me, await withChapters(db, ev))) return fail("Not allowed.");
  if (ev.closedAt) return fail(CLOSED);
  if (ev.status !== "scheduled" && ev.status !== "completed" && ev.status !== "reported") {
    return fail("Schedule the event before filing the report.");
  }
  const early = notYet(ev);
  if (early) return fail(early);
  const parsed = reportSchema.safeParse({
    // Left out when empty: Number("") is 0, and that would file the report as "nobody came".
    attendeeCount: str(fd, "attendeeCount") || undefined,
    guestCount: str(fd, "guestCount") || undefined,
    budgetActual: readAmount(str(fd, "budgetActual")),
    reportNotes: str(fd, "reportNotes"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const r = parsed.data;
  await db
    .update(events)
    .set({
      attendeeCount: r.attendeeCount,
      guestCount: r.guestCount ?? null,
      budgetActual: r.budgetActual || null,
      reportNotes: r.reportNotes || null,
      reportSubmittedAt: new Date(),
      status: "reported",
      updatedAt: new Date(),
    })
    .where(eq(events.id, eventId));
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "event.reported", entityType: "event", entityId: ev.id, summary: `Report submitted for "${ev.title}" (${r.attendeeCount} attendees)` });
  // Straight from Scheduled to Reported: this is the first the volunteers hear that it is over.
  if (ev.status === "scheduled") await notify(db, await eventPeopleIds(db, ev.id), feedbackNote(ev));
  revalidatePath("/", "layout");
  return succeed("Report submitted. Event marked as reported.");
}

export async function deleteEvent(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const eventId = idOf(fd, "eventId");
  const db = await getDb();
  const [ev] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) return fail("Event not found.");
  if (!canApproveEvent(me, await withChapters(db, ev))) return fail("Only the SB ExCom or the chapter's ExCom can delete events.");
  if (ev.closedAt) return fail("This event is closed and people's hours depend on it. The SB ExCom has to reopen it first.");
  const eventTeams = await db.select({ id: teams.id }).from(teams).where(eq(teams.eventId, eventId));
  await clearEventSeats(db, eventId, eventTeams.map((t) => t.id));
  await db.delete(events).where(eq(events.id, eventId));
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "event.deleted", entityType: "event", entityId: eventId, summary: `Event "${ev.title}" deleted` });
  revalidatePath("/", "layout");
  const slug = str(fd, "branchSlug");
  if (slug) redirect(`/b/${slug}/events`);
  return succeed("Event deleted.");
}
