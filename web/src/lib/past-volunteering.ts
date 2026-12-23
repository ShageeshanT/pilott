import { and, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { events, eventVolunteers, ieeeMembers, notifications, pastVolunteers, pastVolunteerSeats, roleAssignments, users, type PastVolunteer } from "@/db/schema";
import { DONE_EVENT_STATUSES } from "./constants";
import { logLine } from "./db-error";
import { fullName, pluralize } from "./utils";
import { cleanFormNumber, namesTouch, studentIdOfEmail } from "./volunteer-form";

/**
 * What people did before Pilott, from the form the branch's volunteers filled in. It waits in
 * past_volunteers until its owner has proven who they are, and then moves onto their record.
 *
 * No "server-only" here: scripts/import-past-volunteers.ts and the first-boot setup use it too.
 */

/** Puts events on someone's record as plain volunteering, and tells them once. */
async function addToRecord(db: Db, person: { id: string; inBranch: boolean }, branchId: string, seats: { eventId: string; role: string }[]) {
  if (!seats.length) return 0;
  // Never role_assignments: people typed these roles themselves, and there a lead or a chair gives permissions.
  const added = await db
    .insert(eventVolunteers)
    .values(seats.map((s) => ({ branchId, eventId: s.eventId, userId: person.id, role: s.role, status: "registered" as const })))
    .onConflictDoNothing({ target: [eventVolunteers.eventId, eventVolunteers.userId] })
    .returning({ eventId: eventVolunteers.eventId });
  if (added.length && person.inBranch) {
    const over = await db.select({ id: events.id }).from(events).where(and(inArray(events.id, added.map((a) => a.eventId)), inArray(events.status, DONE_EVENT_STATUSES)));
    await db.insert(notifications).values({
      userId: person.id,
      branchId,
      kind: "volunteer",
      title: `${pluralize(added.length, over.length === added.length ? "past event" : "event")} ${added.length === 1 ? "is" : "are"} on your record`,
      body: `From the branch's volunteer form. ${over.length ? "Add your hours, so the ExCom can verify them." : "You can add your hours once it is over."}`,
      path: "/volunteer",
    });
  }
  return added.length;
}

/**
 * Hands these waiting people's events to one account. Whoever comes first keeps them: of two sign-ins
 * at the same moment, the second waits for the first and then finds nothing left to take.
 */
async function hand(db: Db, person: { id: string; inBranch: boolean }, waiting: Pick<PastVolunteer, "id" | "branchId">[]) {
  if (!waiting.length) return 0;
  const taken = await db
    .update(pastVolunteers)
    .set({ userId: person.id, claimedAt: new Date(), updatedAt: new Date() })
    .where(and(inArray(pastVolunteers.id, waiting.map((w) => w.id)), isNull(pastVolunteers.userId)))
    .returning({ id: pastVolunteers.id, branchId: pastVolunteers.branchId, phone: pastVolunteers.phone, faculty: pastVolunteers.faculty });
  if (!taken.length) return 0;

  const seats = await db
    .select({ volunteerId: pastVolunteerSeats.volunteerId, eventId: pastVolunteerSeats.eventId, role: pastVolunteerSeats.role })
    .from(pastVolunteerSeats)
    .where(inArray(pastVolunteerSeats.volunteerId, taken.map((t) => t.id)));
  let added = 0;
  for (const branchId of new Set(taken.map((t) => t.branchId))) {
    const rows = new Set(taken.filter((t) => t.branchId === branchId).map((t) => t.id));
    const mine = new Map(seats.filter((s) => rows.has(s.volunteerId)).map((s) => [s.eventId, s]));
    added += await addToRecord(db, person, branchId, [...mine.values()]);
  }

  // Only what they have not filled in themselves.
  const phone = taken.find((t) => t.phone)?.phone ?? null;
  const faculty = taken.find((t) => t.faculty)?.faculty ?? null;
  if (phone || faculty) {
    await db
      .update(users)
      .set({ phone: sql`coalesce(${users.phone}, ${phone}::text)`, degreeProgram: sql`coalesce(${users.degreeProgram}, ${faculty}::text)`, updatedAt: new Date() })
      .where(eq(users.id, person.id));
  }
  return added;
}

/** The same as claimPastVolunteering, inside someone else's transaction. A failure is theirs to handle. */
export async function claimWithin(db: Db, userId: string): Promise<number> {
  const [row] = await db
    .select({ user: users, member: { memberNumber: ieeeMembers.memberNumber, firstName: ieeeMembers.firstName, lastName: ieeeMembers.lastName } })
    .from(users)
    .leftJoin(ieeeMembers, eq(ieeeMembers.id, users.ieeeMemberId))
    .where(and(eq(users.id, userId), isNotNull(users.emailVerifiedAt), eq(users.isOwner, false)))
    .limit(1);
  if (!row) return 0;
  const seats = await db.select({ branchId: roleAssignments.branchId }).from(roleAssignments).where(and(eq(roleAssignments.userId, userId), isNotNull(roleAssignments.branchId)));
  const branchIds = [...new Set(seats.map((s) => s.branchId!))];
  if (!branchIds.length) return 0;

  // Three things can be proven: the address, the registration number inside a SLIIT address, and a
  // member number the roster has under this person's address. A number they only typed proves nothing.
  const email = row.user.email.toLowerCase();
  const studentId = studentIdOfEmail(email);
  const memberNumber = cleanFormNumber(row.member?.memberNumber);
  const found = await db
    .select()
    .from(pastVolunteers)
    .where(
      and(
        inArray(pastVolunteers.branchId, branchIds),
        isNull(pastVolunteers.userId),
        or(
          sql`${email} = any(${pastVolunteers.emails})`,
          studentId ? sql`${studentId} = any(${pastVolunteers.studentIds})` : undefined,
          memberNumber ? sql`${memberNumber} = any(${pastVolunteers.memberNumbers})` : undefined,
        ),
      ),
    );
  // The form was typed by hand, and one wrong digit makes a number someone else's. So a number has to
  // come with a name that fits; if it does not, the ExCom can still link the two on the event's page.
  // An address needs that only when a different registration number stands beside it.
  const names = [fullName(row.user), row.member ? fullName(row.member) : ""];
  const theirs = found.filter((p) => {
    const otherNumber = !!studentId && p.studentIds.length > 0 && !p.studentIds.includes(studentId);
    return (p.emails.includes(email) && !otherNumber) || names.some((n) => namesTouch(p.fullName, n));
  });
  return hand(db, { id: userId, inBranch: true }, theirs);
}

/**
 * Moves someone's past volunteering onto their record, once they have proven who they are. Safe to call
 * at any time and as often as you like. Answers how many events were added. Whatever goes wrong in here
 * is logged and never gets in the way of signing in.
 */
export async function claimPastVolunteering(db: Db, userId: string): Promise<number> {
  try {
    return await db.transaction((tx) => claimWithin(tx, userId));
  } catch (err) {
    console.error(`[pilott] past volunteering could not be added: ${logLine(err)}`);
    return 0;
  }
}

/** The SB ExCom says whose this is, for someone who signed up with an address the form does not have. */
export async function linkPastVolunteer(db: Db, waiting: Pick<PastVolunteer, "id" | "branchId">, userId: string) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select({ userId: pastVolunteers.userId }).from(pastVolunteers).where(eq(pastVolunteers.id, waiting.id)).for("update");
    if (!before || before.userId) return null;
    return hand(tx, { id: userId, inBranch: true }, [waiting]);
  });
}

/** For the loading script: events that came in for someone who already has their history. */
export async function addForClaimed(db: Db, person: { userId: string; branchId: string }, seats: { eventId: string; role: string }[]) {
  const [seat] = await db.select({ id: roleAssignments.id }).from(roleAssignments).where(and(eq(roleAssignments.userId, person.userId), eq(roleAssignments.branchId, person.branchId))).limit(1);
  return addToRecord(db, { id: person.userId, inBranch: !!seat }, person.branchId, seats);
}

/** The people from the form who worked on this event and have no account yet, by name. */
export async function waitingOnEvent(db: Db, eventId: string) {
  return db
    .select({
      id: pastVolunteers.id,
      fullName: pastVolunteers.fullName,
      role: pastVolunteerSeats.role,
      emails: pastVolunteers.emails,
      studentIds: pastVolunteers.studentIds,
      events: sql<number>`(select count(*)::int from ${pastVolunteerSeats} s where s.volunteer_id = ${pastVolunteers.id})`,
    })
    .from(pastVolunteerSeats)
    .innerJoin(pastVolunteers, eq(pastVolunteers.id, pastVolunteerSeats.volunteerId))
    .where(and(eq(pastVolunteerSeats.eventId, eventId), isNull(pastVolunteers.userId)))
    .orderBy(sql`lower(${pastVolunteers.fullName})`);
}
