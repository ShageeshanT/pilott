"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { events, eventVolunteers } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, idOf, SIGNED_OUT, str, succeed, type ActionState } from "@/lib/action-state";
import { logActivity } from "@/lib/activity";
import { withChapters } from "@/lib/event-chapters";
import { fillSeat } from "@/lib/event-seat";
import { personName } from "@/lib/membership";
import { notify } from "@/lib/notify";
import { canManageEvent } from "@/lib/permissions";

/** The organisers say yes to someone who asked to join, in the job they asked for or another one. */
export async function acceptJoinRequest(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const db = await getDb();
  const [seat] = await db.select().from(eventVolunteers).where(eq(eventVolunteers.id, idOf(fd, "seatId"))).limit(1);
  const [row] = seat ? await db.select().from(events).where(eq(events.id, seat.eventId)).limit(1) : [];
  if (!seat || !row) return fail("This request is gone. They may have taken it back.");
  const ev = await withChapters(db, row);
  if (!canManageEvent(me, ev)) return fail("Only the people running this event can answer requests.");
  const role = str(fd, "role").slice(0, 60) || seat.role;

  const problem = await fillSeat(db, { id: seat.id, eventId: ev.id, status: "requested", role, invitedById: me.id }, (job) => `${job} was just filled. Give them another job.`);
  // Also after a refusal: the page that sent this is out of date, and needs the places as they are now.
  revalidatePath("/", "layout");
  if (problem) return fail(problem);

  const name = await personName(db, seat.userId);
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "oc.accepted", entityType: "event", entityId: ev.id, summary: `${name} joined "${ev.title}" as ${role}` });
  await notify(db, [seat.userId], { branchId: ev.branchId, kind: "volunteer", title: `You're in: "${ev.title}"`, body: `As ${role}`, path: `/events/${ev.id}` }, me.id);
  return succeed(`${name} is volunteering for this event.`);
}
