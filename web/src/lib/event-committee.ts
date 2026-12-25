import { and, eq, inArray, ne } from "drizzle-orm";
import type { Db } from "@/db/client";
import { events, roleAssignments, users } from "@/db/schema";

/**
 * Makes `userId` the event's Chair. There is one Chair seat: whoever held it becomes Vice Chair,
 * and events.lead_user_id is kept in step so lists can show the Chair without another join.
 * Plain helper (not a server action) so it can only be reached through checked actions.
 */
/** SB ExCom, chapter ExCom, or the branch account. Volunteers cannot chair an event. */
export async function userMayChairEvent(db: Db, userId: string, branchId: string) {
  const [u] = await db.select({ isOwner: users.isOwner }).from(users).where(eq(users.id, userId)).limit(1);
  if (u?.isOwner) return true;
  const [seat] = await db
    .select({ id: roleAssignments.id })
    .from(roleAssignments)
    .where(
      and(
        eq(roleAssignments.userId, userId),
        eq(roleAssignments.branchId, branchId),
        inArray(roleAssignments.role, ["owner", "excom"]),
        inArray(roleAssignments.scopeType, ["branch", "chapter"]),
      ),
    )
    .limit(1);
  return !!seat;
}

export async function setEventChair(db: Db, eventId: string, userId: string, actorId: string) {
  const [ev] = await db.select({ branchId: events.branchId, leadUserId: events.leadUserId }).from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) return;
  await db
    .update(roleAssignments)
    .set({ positionTitle: "Vice Chair", updatedAt: new Date() })
    .where(and(eq(roleAssignments.scopeType, "event"), eq(roleAssignments.scopeId, eventId), eq(roleAssignments.positionTitle, "Chair"), ne(roleAssignments.userId, userId)));
  await db
    .insert(roleAssignments)
    .values({ userId, scopeType: "event", scopeId: eventId, branchId: ev.branchId, role: "excom", positionTitle: "Chair", assignedById: actorId })
    .onConflictDoUpdate({
      target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
      set: { role: "excom", positionTitle: "Chair", assignedById: actorId, updatedAt: new Date() },
    });
  if (ev.leadUserId !== userId) await db.update(events).set({ leadUserId: userId, updatedAt: new Date() }).where(eq(events.id, eventId));
}

/** Drops every committee and team seat under an event (team seats have no FK to teams, so cascade cannot do it). */
export async function clearEventSeats(db: Db, eventId: string, teamIds: string[]) {
  await db.delete(roleAssignments).where(and(eq(roleAssignments.scopeType, "event"), eq(roleAssignments.scopeId, eventId)));
  for (const teamId of teamIds) {
    await db.delete(roleAssignments).where(and(eq(roleAssignments.scopeType, "team"), eq(roleAssignments.scopeId, teamId)));
  }
}
