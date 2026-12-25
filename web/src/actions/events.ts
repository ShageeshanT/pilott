"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { events, eventStatusEnum, eventTypeEnum, teams } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, fromZod, str, succeed, type ActionState } from "@/lib/action-state";
import { EVENT_STATUS_LABELS } from "@/lib/constants";
import { branchMayCreateEvents } from "@/lib/billing";
import { canAppointEventChair, canApproveEvent, canManageEvent, canPropose } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { branchChapterIds, setEventChapters, withChapters } from "@/lib/event-chapters";
import { clearEventSeats, setEventChair, userMayChairEvent } from "@/lib/event-committee";

const eventSchema = z.object({
  title: z.string().min(3, "Give the event a title").max(160),
  type: z.enum(eventTypeEnum.enumValues),
  // One chapter, several for a collab, or none for a branch-wide event.
  chapterIds: z.array(z.string().uuid()).max(20),
  description: z.string().max(4000).optional().or(z.literal("")),
  startsAt: z.string().optional().or(z.literal("")),
  endsAt: z.string().optional().or(z.literal("")),
  venue: z.string().max(200).optional().or(z.literal("")),
  isOnline: z.boolean(),
  budgetEstimate: z.string().regex(/^\d+(\.\d{1,2})?$/, "Enter an amount like 25000 or 25000.50").optional().or(z.literal("")),
  leadUserId: z.string().uuid().optional().or(z.literal("")),
});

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
    budgetEstimate: str(fd, "budgetEstimate"),
    leadUserId: str(fd, "leadUserId"),
  });
}

function toDate(v: string | undefined) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function createEvent(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const branchId = str(fd, "branchId");
  const branchSlug = str(fd, "branchSlug");
  if (!canPropose(me, branchId)) return fail("Join the branch first to propose events.");
  if (!(await branchMayCreateEvents(branchId, me.isOwner))) return fail("This branch needs an active Pilott subscription before new events can be proposed.");
  const parsed = readEvent(fd);
  if (!parsed.success) return fromZod(parsed.error);
  const e = parsed.data;
  const startsAt = toDate(e.startsAt);
  const endsAt = toDate(e.endsAt);
  if (startsAt && endsAt && endsAt < startsAt) return fail("End must be after start.", { endsAt: "Before start" });

  const db = await getDb();
  const chapterIds = await branchChapterIds(db, branchId, e.chapterIds);
  if (chapterIds.length !== new Set(e.chapterIds).size) return fail("One of those chapters was not found.", { chapterIds: "Pick again" });
  const chapterId = chapterIds[0] ?? null;
  const approveNow = fd.get("approveNow") === "on" && canApproveEvent(me, { branchId, chapterId, chapterIds });

  // Anyone in the branch may propose. The proposer is never seated as Chair;
  // the Student Branch account or ExCom appoints the Chair afterwards.
  let leadUserId: string | null = null;
  if (e.leadUserId && canAppointEventChair(me, { branchId, chapterId, chapterIds })) {
    if (!(await userMayChairEvent(db, e.leadUserId, branchId))) {
      return fail("Only someone on the SB or chapter ExCom can be event Chair.");
    }
    leadUserId = e.leadUserId;
  }

  const [event] = await db
    .insert(events)
    .values({
      branchId,
      chapterId,
      title: e.title,
      type: e.type,
      status: approveNow ? "approved" : "proposed",
      description: e.description || null,
      startsAt,
      endsAt,
      venue: e.venue || null,
      isOnline: e.isOnline,
      budgetEstimate: e.budgetEstimate || null,
      leadUserId,
      createdById: me.id,
    })
    .returning();

  await setEventChapters(db, event.id, chapterIds);
  if (event.leadUserId) await setEventChair(db, event.id, event.leadUserId, me.id);

  await logActivity(db, { branchId, actorUserId: me.id, action: "event.created", entityType: "event", entityId: event.id, summary: `Event "${event.title}" ${approveNow ? "created and approved" : "proposed"}` });
  revalidatePath("/", "layout");
  redirect(`/b/${branchSlug}/events/${event.id}`);
}

export async function updateEvent(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const eventId = str(fd, "eventId");
  const db = await getDb();
  const [ev] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) return fail("Event not found.");
  const scoped = await withChapters(db, ev);
  if (!canManageEvent(me, scoped)) return fail("Not allowed.");
  const parsed = readEvent(fd);
  if (!parsed.success) return fromZod(parsed.error);
  const e = parsed.data;
  const startsAt = toDate(e.startsAt);
  const endsAt = toDate(e.endsAt);
  if (startsAt && endsAt && endsAt < startsAt) return fail("End must be after start.", { endsAt: "Before start" });
  const chapterIds = await branchChapterIds(db, ev.branchId, e.chapterIds);
  if (chapterIds.length !== new Set(e.chapterIds).size) return fail("One of those chapters was not found.", { chapterIds: "Pick again" });
  let leadUserId = ev.leadUserId;
  const nextLead = e.leadUserId || ev.leadUserId;
  if (nextLead !== ev.leadUserId) {
    if (!canAppointEventChair(me, { branchId: ev.branchId, chapterId: chapterIds[0] ?? null, chapterIds })) {
      return fail("Only the Student Branch account or ExCom can appoint the Chair.");
    }
    if (nextLead && !(await userMayChairEvent(db, nextLead, ev.branchId))) {
      return fail("Only someone on the SB or chapter ExCom can be event Chair.");
    }
    leadUserId = nextLead;
  }

  await db
    .update(events)
    .set({
      title: e.title,
      type: e.type,
      description: e.description || null,
      startsAt,
      endsAt,
      venue: e.venue || null,
      isOnline: e.isOnline,
      budgetEstimate: e.budgetEstimate || null,
      leadUserId,
      updatedAt: new Date(),
    })
    .where(eq(events.id, eventId));

  // Also moves the event's teams under its first chapter, so that chapter's ExCom keeps access to them.
  await setEventChapters(db, eventId, chapterIds);
  if (leadUserId && leadUserId !== ev.leadUserId) await setEventChair(db, eventId, leadUserId, me.id);
  revalidatePath("/", "layout");
  return succeed("Event updated.");
}

export async function setEventStatus(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const eventId = str(fd, "eventId");
  const status = str(fd, "status");
  if (!(eventStatusEnum.enumValues as string[]).includes(status)) return fail("Unknown status.");
  const next = status as (typeof eventStatusEnum.enumValues)[number];
  const db = await getDb();
  const [row] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!row) return fail("Event not found.");
  const ev = await withChapters(db, row);

  const needsApprover = next === "approved" || next === "cancelled" || (ev.status === "proposed" && next !== "proposed");
  if (needsApprover ? !canApproveEvent(me, ev) : !canManageEvent(me, ev)) return fail("Not allowed.");
  if (next === "reported" && !ev.reportSubmittedAt) return fail("Submit the post-event report first.");

  await db.update(events).set({ status: next, updatedAt: new Date() }).where(eq(events.id, eventId));
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "event.status", entityType: "event", entityId: ev.id, summary: `"${ev.title}" moved to ${EVENT_STATUS_LABELS[next]}` });
  revalidatePath("/", "layout");
  return succeed(`Event is now ${EVENT_STATUS_LABELS[next].toLowerCase()}.`);
}

const reportSchema = z.object({
  attendeeCount: z.coerce.number().int().min(0).max(100000),
  guestCount: z.coerce.number().int().min(0).max(100000).optional(),
  budgetActual: z.string().regex(/^\d+(\.\d{1,2})?$/, "Enter an amount").optional().or(z.literal("")),
  reportNotes: z.string().max(6000).optional().or(z.literal("")),
});

export async function submitReport(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const eventId = str(fd, "eventId");
  const db = await getDb();
  const [ev] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) return fail("Event not found.");
  if (!canManageEvent(me, await withChapters(db, ev))) return fail("Not allowed.");
  if (ev.status !== "completed" && ev.status !== "reported") {
    return fail("Mark the event completed before filing the report.");
  }
  const parsed = reportSchema.safeParse({
    attendeeCount: str(fd, "attendeeCount"),
    guestCount: str(fd, "guestCount") || undefined,
    budgetActual: str(fd, "budgetActual"),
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
  revalidatePath("/", "layout");
  return succeed("Report submitted. Event marked as reported.");
}

export async function deleteEvent(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const eventId = str(fd, "eventId");
  const db = await getDb();
  const [ev] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) return fail("Event not found.");
  if (!canApproveEvent(me, await withChapters(db, ev))) return fail("Only the Student Branch account can delete events.");
  const eventTeams = await db.select({ id: teams.id }).from(teams).where(eq(teams.eventId, eventId));
  await clearEventSeats(db, eventId, eventTeams.map((t) => t.id));
  await db.delete(events).where(eq(events.id, eventId));
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "event.deleted", entityType: "event", entityId: eventId, summary: `Event "${ev.title}" deleted` });
  revalidatePath("/", "layout");
  const slug = str(fd, "branchSlug");
  if (slug) redirect(`/b/${slug}/events`);
  return succeed("Event deleted.");
}
