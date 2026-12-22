import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db/client";
import { eventChapters, eventVolunteers, notifications, roleAssignments, teams } from "@/db/schema";

export type NotificationKind = "event" | "volunteer" | "feedback" | "letter" | "award" | "task" | "role" | "announcement";

/**
 * Puts a line under the bell for each of these people. `path` is where it leads inside the branch
 * ("/events/<id>"). The person who caused it is left out: nobody needs telling what they just did.
 * A notification that cannot be saved never undoes the action it is about.
 */
export async function notify(
  db: Db,
  to: Iterable<string | null | undefined>,
  note: { branchId: string; kind: NotificationKind; title: string; body?: string | null; path: string },
  except?: string | null,
) {
  const ids = [...new Set(to)].filter((id): id is string => !!id && id !== except);
  if (!ids.length) return 0;
  try {
    for (let i = 0; i < ids.length; i += 500) {
      await db.insert(notifications).values(ids.slice(i, i + 500).map((userId) => ({ userId, branchId: note.branchId, kind: note.kind, title: note.title.slice(0, 200), body: note.body?.slice(0, 1000) || null, path: note.path })));
    }
    return ids.length;
  } catch (err) {
    console.error("[pilott] could not save notifications", err);
    return 0;
  }
}

/** Everyone on the SB ExCom, and the branch account itself. */
export async function branchExcomIds(db: Db, branchId: string) {
  const rows = await db
    .select({ userId: roleAssignments.userId })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.scopeType, "branch"), eq(roleAssignments.scopeId, branchId), inArray(roleAssignments.role, ["excom", "owner"])));
  return rows.map((r) => r.userId);
}

/** Who can approve an event: the ExCom of the chapters organising it, or the SB ExCom for a branch-wide one. */
export async function eventApproverIds(db: Db, ev: { id: string; branchId: string }) {
  const rows = await db
    .select({ userId: roleAssignments.userId })
    .from(roleAssignments)
    .innerJoin(eventChapters, eq(eventChapters.chapterId, roleAssignments.scopeId))
    .where(and(eq(roleAssignments.scopeType, "chapter"), eq(roleAssignments.role, "excom"), eq(eventChapters.eventId, ev.id)));
  return rows.length ? rows.map((r) => r.userId) : branchExcomIds(db, ev.branchId);
}

/** The event's own committee, or whoever is above it when it has none yet. */
export async function eventOrganiserIds(db: Db, ev: { id: string; branchId: string; leadUserId: string | null }) {
  const rows = await db
    .select({ userId: roleAssignments.userId })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.scopeType, "event"), eq(roleAssignments.scopeId, ev.id)));
  const ids = [...rows.map((r) => r.userId), ...(ev.leadUserId ? [ev.leadUserId] : [])];
  return ids.length ? ids : eventApproverIds(db, ev);
}

/** Everyone working on an event: its committee, its teams and the volunteers who joined. */
export async function eventPeopleIds(db: Db, eventId: string) {
  const [committee, team, volunteers] = await Promise.all([
    db
      .select({ userId: roleAssignments.userId })
      .from(roleAssignments)
      .where(and(eq(roleAssignments.scopeType, "event"), eq(roleAssignments.scopeId, eventId))),
    db
      .select({ userId: roleAssignments.userId })
      .from(roleAssignments)
      .innerJoin(teams, eq(teams.id, roleAssignments.scopeId))
      .where(and(eq(roleAssignments.scopeType, "team"), eq(teams.eventId, eventId))),
    db
      .select({ userId: eventVolunteers.userId })
      .from(eventVolunteers)
      .where(and(eq(eventVolunteers.eventId, eventId), eq(eventVolunteers.status, "registered"))),
  ]);
  return [...new Set([...committee, ...team, ...volunteers].map((r) => r.userId))];
}
