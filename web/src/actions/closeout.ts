"use server";

import { and, count, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { events, volunteerFeedback } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, idOf, SIGNED_OUT, str, succeed, type ActionState } from "@/lib/action-state";
import { logActivity } from "@/lib/activity";
import { CLOSEOUT_ITEMS, DONE_EVENT_STATUSES } from "@/lib/constants";
import { withChapters } from "@/lib/event-chapters";
import { branchExcomIds, eventPeopleIds, notify } from "@/lib/notify";
import { canApproveEvent, canManageBranch, canManageEvent } from "@/lib/permissions";
import { pluralize } from "@/lib/utils";

async function load(fd: FormData) {
  const me = await getCurrentUser();
  if (!me) return { error: fail(SIGNED_OUT) };
  const db = await getDb();
  const [row] = await db.select().from(events).where(eq(events.id, idOf(fd, "eventId"))).limit(1);
  if (!row) return { error: fail("Event not found.") };
  return { me, db, ev: await withChapters(db, row) };
}

/** Ticks (done=1) or unticks (done=0) one of the boxes the committee looks after itself. */
export async function toggleCloseoutItem(fd: FormData): Promise<ActionState> {
  const ctx = await load(fd);
  if ("error" in ctx) return ctx.error!;
  const { me, db, ev } = ctx;
  if (!canManageEvent(me, ev)) return fail("Only the people running this event can tick these.");
  if (ev.closedAt) return fail("This event is closed.");
  if (!DONE_EVENT_STATUSES.includes(ev.status)) return fail("Tick these once the event is over.");
  const item = CLOSEOUT_ITEMS.find((i) => i.key === str(fd, "item"));
  if (!item) return fail("Unknown item.");
  // Changed inside the database, so two people ticking different boxes at once keep both ticks.
  const without = sql`${events.closeout} - ${item.key}::text`;
  await db
    .update(events)
    .set({ closeout: str(fd, "done") === "1" ? sql`(${without}) || ${JSON.stringify([item.key])}::jsonb` : without, updatedAt: new Date() })
    .where(and(eq(events.id, ev.id), isNull(events.closedAt)));
  revalidatePath("/", "layout");
  return succeed();
}

/**
 * Closes an event for good: its volunteers and hours can no longer change, so the letters built on
 * them stay true. Needs the report, and nobody's hours still waiting for an answer.
 */
export async function closeEvent(fd: FormData): Promise<ActionState> {
  const ctx = await load(fd);
  if ("error" in ctx) return ctx.error!;
  const { me, db, ev } = ctx;
  if (!canApproveEvent(me, ev)) return fail("Only the SB ExCom or the chapter's ExCom can close an event.");
  if (ev.closedAt) return fail("This event is already closed.");
  if (!ev.reportSubmittedAt || ev.status !== "reported") return fail("File the event report first.");
  // Locked first, so hours sent at this moment are either counted here or refused, and two people
  // closing at once close it once.
  const problem = await db.transaction(async (tx) => {
    const [now] = await tx.select({ closedAt: events.closedAt }).from(events).where(eq(events.id, ev.id)).for("no key update");
    if (!now || now.closedAt) return "This event is already closed.";
    const [waiting] = await tx
      .select({ n: count() })
      .from(volunteerFeedback)
      .where(and(eq(volunteerFeedback.eventId, ev.id), eq(volunteerFeedback.status, "submitted")));
    if (waiting.n) return `${pluralize(waiting.n, "person's", "people's")} hours are still waiting to be verified.`;
    await tx.update(events).set({ closedAt: new Date(), closedById: me.id, updatedAt: new Date() }).where(eq(events.id, ev.id));
    return null;
  });
  if (problem) return fail(problem);
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "event.closed", entityType: "event", entityId: ev.id, summary: `"${ev.title}" closed, hours are final` });
  await notify(db, await eventPeopleIds(db, ev.id), { branchId: ev.branchId, kind: "event", title: `"${ev.title}" is closed`, body: "Your hours are final. You can ask for an appreciation letter.", path: "/service-letter" }, me.id);
  revalidatePath("/", "layout");
  return succeed("Event closed. Its hours are final.");
}

/** For a mistake found later. The SB ExCom only, and it is written in the activity log. */
export async function reopenEvent(fd: FormData): Promise<ActionState> {
  const ctx = await load(fd);
  if ("error" in ctx) return ctx.error!;
  const { me, db, ev } = ctx;
  if (!canManageBranch(me, ev.branchId)) return fail("Only the SB ExCom can reopen a closed event.");
  if (!ev.closedAt) return fail("This event is not closed.");
  await db.update(events).set({ closedAt: null, closedById: null, updatedAt: new Date() }).where(eq(events.id, ev.id));
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "event.reopened", entityType: "event", entityId: ev.id, summary: `"${ev.title}" reopened, hours can change again` });
  await notify(db, await branchExcomIds(db, ev.branchId), { branchId: ev.branchId, kind: "event", title: `"${ev.title}" was reopened`, path: `/events/${ev.id}` }, me.id);
  revalidatePath("/", "layout");
  return succeed("Event reopened.");
}
