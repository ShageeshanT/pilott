import "server-only";
import { and, eq, isNotNull, or } from "drizzle-orm";
import type { Db } from "@/db/client";
import { chapters, pastPositions, roleAssignments, teams, users, type RoleAssignment } from "@/db/schema";
import { dayKey } from "./time";
import { fullName } from "./utils";

/**
 * Leaves out sign-ups nobody has confirmed: anyone can type another person's name and address. An
 * account an officer opened counts. For queries that join `users` to `role_assignments`.
 */
export const realPerson = or(isNotNull(users.emailVerifiedAt), isNotNull(roleAssignments.assignedById))!;

/** Whether this account has any role in the branch. Every id picked in a form goes through this before it gets a seat. */
export async function inBranch(db: Db, userId: string, branchId: string) {
  const [row] = await db
    .select({ id: roleAssignments.id })
    .from(roleAssignments)
    .innerJoin(users, eq(users.id, roleAssignments.userId))
    .where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.branchId, branchId), realPerson))
    .limit(1);
  return !!row;
}

/**
 * Whether an officer gave this account a seat. Then it was opened on purpose, and a stranger who
 * signs up with the same address must not replace it.
 */
export async function hasGivenSeat(db: Db, userId: string) {
  const [row] = await db
    .select({ id: roleAssignments.id })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.userId, userId), isNotNull(roleAssignments.assignedById)))
    .limit(1);
  return !!row;
}

export async function personName(db: Db, userId: string) {
  const [u] = await db.select({ firstName: users.firstName, lastName: users.lastName }).from(users).where(eq(users.id, userId)).limit(1);
  return u ? fullName(u) : "Someone";
}

/**
 * Called just before a seat is taken away or handed a new title, so the person's record keeps the
 * position they held. Event seats need nothing here: the event itself stays on their record.
 */
export async function keepPastPosition(db: Db, seat: RoleAssignment) {
  if (!seat.branchId || !seat.scopeId) return;
  let title = seat.positionTitle;
  let place: string | null = null;
  if (seat.scopeType === "branch" && seat.role === "excom") {
    title ??= "ExCom member";
    place = "Student Branch ExCom";
  } else if (seat.scopeType === "chapter") {
    title ??= "Committee member";
    const [ch] = await db.select({ name: chapters.name }).from(chapters).where(eq(chapters.id, seat.scopeId)).limit(1);
    place = ch?.name ?? null;
  } else if (seat.scopeType === "team" && seat.role === "lead") {
    title = "Team lead";
    const [team] = await db.select({ name: teams.name, eventId: teams.eventId }).from(teams).where(eq(teams.id, seat.scopeId)).limit(1);
    place = team && !team.eventId ? team.name : null;
  }
  if (!title || !place) return;
  const today = dayKey();
  const startedOn = seat.termStart ?? dayKey(seat.createdAt);
  // A seat given by mistake and taken back the same day is not a position anyone held.
  if (startedOn >= today) return;
  await db.insert(pastPositions).values({
    branchId: seat.branchId,
    userId: seat.userId,
    kind: seat.scopeType,
    title,
    place,
    startedOn,
    endedOn: seat.termEnd && seat.termEnd < today && seat.termEnd >= startedOn ? seat.termEnd : today,
  });
}
