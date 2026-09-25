"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { chapters, events, eventStatusEnum, eventTypeEnum, roleAssignments, teams } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, fromZod, str, succeed, type ActionState } from "@/lib/action-state";
import { CHIP_COLORS, EVENT_STATUS_LABELS, type ChipColor } from "@/lib/constants";
import { canApproveEvent, canContribute, canManageEvent } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { pickColor } from "@/lib/utils";

const eventSchema = z.object({
  title: z.string().min(3, "Give the event a title").max(160),
  type: z.enum(eventTypeEnum.enumValues),
  chapterId: z.string().uuid().optional().or(z.literal("")),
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
    chapterId: str(fd, "chapterId"),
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
  if (!canContribute(me, branchId)) return fail("Join a team first to propose events.");
  const parsed = readEvent(fd);
  if (!parsed.success) return fromZod(parsed.error);
  const e = parsed.data;
  const startsAt = toDate(e.startsAt);
  const endsAt = toDate(e.endsAt);
  if (startsAt && endsAt && endsAt < startsAt) return fail("End must be after start.", { endsAt: "Before start" });

  const db = await getDb();
  const chapterId = e.chapterId || null;
  if (chapterId) {
    const [ch] = await db.select({ id: chapters.id }).from(chapters).where(and(eq(chapters.id, chapterId), eq(chapters.branchId, branchId))).limit(1);
    if (!ch) return fail("Chapter not found.", { chapterId: "Pick another" });
  }
  const approveNow = fd.get("approveNow") === "on" && canApproveEvent(me, { branchId, chapterId });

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
      leadUserId: e.leadUserId || me.id,
      createdById: me.id,
    })
    .returning();

  // Every event gets an organizing committee team.
  const [oc] = await db
    .insert(teams)
    .values({ branchId, chapterId, eventId: event.id, kind: "event", name: `${event.title} OC`, color: pickColor<ChipColor>(CHIP_COLORS, event.id) })
    .returning();
  await db
    .insert(roleAssignments)
    .values({ userId: event.leadUserId!, scopeType: "team", scopeId: oc.id, branchId, role: "lead", assignedById: me.id })
    .onConflictDoNothing();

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
  if (!canManageEvent(me, ev)) return fail("Not allowed.");
  const parsed = readEvent(fd);
  if (!parsed.success) return fromZod(parsed.error);
  const e = parsed.data;
  const startsAt = toDate(e.startsAt);
  const endsAt = toDate(e.endsAt);
  if (startsAt && endsAt && endsAt < startsAt) return fail("End must be after start.", { endsAt: "Before start" });
  const chapterId = e.chapterId || null;
  const leadUserId = e.leadUserId || ev.leadUserId;

  await db
    .update(events)
    .set({
      title: e.title,
      type: e.type,
      chapterId,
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

  if (leadUserId && leadUserId !== ev.leadUserId) {
    const [oc] = await db.select().from(teams).where(eq(teams.eventId, eventId)).limit(1);
    if (oc) {
      await db
        .insert(roleAssignments)
        .values({ userId: leadUserId, scopeType: "team", scopeId: oc.id, branchId: ev.branchId, role: "lead", assignedById: me.id })
        .onConflictDoUpdate({
          target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
          set: { role: "lead", updatedAt: new Date() },
        });
    }
  }
  await db.update(teams).set({ name: `${e.title} OC`, chapterId }).where(eq(teams.eventId, eventId));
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
  const [ev] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) return fail("Event not found.");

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
  if (!canManageEvent(me, ev)) return fail("Not allowed.");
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
  if (!canApproveEvent(me, ev)) return fail("Only branch admins or chapter managers can delete events.");
  const [oc] = await db.select({ id: teams.id }).from(teams).where(eq(teams.eventId, eventId)).limit(1);
  if (oc) await db.delete(roleAssignments).where(and(eq(roleAssignments.scopeType, "team"), eq(roleAssignments.scopeId, oc.id)));
  await db.delete(events).where(eq(events.id, eventId));
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "event.deleted", entityType: "event", entityId: eventId, summary: `Event "${ev.title}" deleted` });
  revalidatePath("/", "layout");
  const slug = str(fd, "branchSlug");
  if (slug) redirect(`/b/${slug}/events`);
  return succeed("Event deleted.");
}
