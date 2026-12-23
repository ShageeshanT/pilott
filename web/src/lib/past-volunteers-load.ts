import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { pastVolunteers, pastVolunteerSeats, roleAssignments, users } from "@/db/schema";
import { pastEventsContext, putProject, type PastEventReport, type PastEvents } from "./past-events";
import { addForClaimed, claimWithin } from "./past-volunteering";
import { dropShared, groupPeople, hasKeys, mergeKeys, samePerson, titleKey, type FormAnswer, type FormPerson } from "./volunteer-form";

/** Loads the answers of the volunteer form. Used by scripts/import-past-volunteers.ts only. */

export type LoadReport = {
  answers: number;
  /** The same person and event, sent in more than once. */
  repeated: number;
  people: { all: number; added: number; known: number };
  /** Emails and numbers that stand under more than one person, so they open nobody's history. */
  sharedKeys: number;
  /** People left with nothing to recognise them by: only the ExCom can link them. */
  withoutKeys: number;
  seats: { added: number; known: number };
  events: (PastEventReport & { people: number })[];
  /** Accounts that got events now. */
  accounts: number;
  accountEvents: number;
};

/** The events on the form: made or found, with what scripts/past-events.json knows about them. */
async function loadEvents(db: Db, branchId: string, people: FormPerson[], answers: FormAnswer[], file: PastEvents) {
  const ctx = await pastEventsContext(db, branchId);
  const ids = new Map<string, string>();
  const report: LoadReport["events"] = [];
  const titles = new Map(answers.toReversed().map((a) => [titleKey(a.event), a.event]));
  for (const [key, title] of titles) {
    // Lists and reports go by this while the event has no date of its own.
    const first = answers.filter((a) => titleKey(a.event) === key && a.at).map((a) => a.at!.getTime());
    const event = await putProject(ctx, title, file, first.length ? new Date(Math.min(...first)) : undefined);
    ids.set(key, event.id);
    report.push({ ...event.report, people: people.filter((p) => p.seats.some((s) => titleKey(s.event) === key)).length });
  }
  return { ids, report };
}

/**
 * Loads everything, and then hands their events to the people who already have an account. Run it inside
 * a transaction. Running it again only adds what is new.
 */
export async function loadPastVolunteers(db: Db, branchId: string, answers: FormAnswer[], file: PastEvents): Promise<LoadReport> {
  const people = groupPeople(answers);
  const { ids, report } = await loadEvents(db, branchId, people, answers, file);

  const stored = await db.select().from(pastVolunteers).where(eq(pastVolunteers.branchId, branchId));
  const used = new Set<string>();
  const rows: { id: string; userId: string | null; person: FormPerson }[] = [];
  let added = 0;
  for (const p of people) {
    const known =
      stored.find((s) => !used.has(s.id) && samePerson({ ...s, name: s.fullName }, p)) ??
      // Someone whose every number was shared with others is only known by name.
      stored.find((s) => !used.has(s.id) && !hasKeys(s) && titleKey(s.fullName) === titleKey(p.name));
    if (known) {
      used.add(known.id);
      Object.assign(known, mergeKeys([known, p]));
      known.phone ??= p.phone;
      known.faculty ??= p.faculty;
      rows.push({ id: known.id, userId: known.userId, person: p });
      continue;
    }
    const [row] = await db
      .insert(pastVolunteers)
      .values({ branchId, fullName: p.name, phone: p.phone, faculty: p.faculty, emails: p.emails, studentIds: p.studentIds, memberNumbers: p.memberNumbers })
      .returning();
    stored.push(row);
    used.add(row.id);
    rows.push({ id: row.id, userId: null, person: p });
    added++;
  }

  // Looked at across everyone, also those from an earlier run.
  const saved = new Map((await db.select().from(pastVolunteers).where(eq(pastVolunteers.branchId, branchId))).map((s) => [s.id, s]));
  const sharedKeys = dropShared(stored);
  for (const s of stored) {
    const was = saved.get(s.id)!;
    const fields = (r: typeof s) => JSON.stringify([r.emails, r.studentIds, r.memberNumbers, r.phone, r.faculty]);
    if (fields(s) === fields(was)) continue;
    await db.update(pastVolunteers).set({ emails: s.emails, studentIds: s.studentIds, memberNumbers: s.memberNumbers, phone: s.phone, faculty: s.faculty, updatedAt: new Date() }).where(eq(pastVolunteers.id, s.id));
  }

  const wanted = rows.flatMap(({ id, person }) => person.seats.map((s) => ({ volunteerId: id, eventId: ids.get(titleKey(s.event))!, role: s.role })));
  const before = new Map(
    (wanted.length ? await db.select().from(pastVolunteerSeats).where(inArray(pastVolunteerSeats.volunteerId, rows.map((r) => r.id))) : []).map((s) => [`${s.volunteerId}:${s.eventId}`, s]),
  );
  const fresh = wanted.filter((s) => !before.has(`${s.volunteerId}:${s.eventId}`));
  if (fresh.length) await db.insert(pastVolunteerSeats).values(fresh);
  const owners = new Map(rows.map((r) => [r.id, r.userId]));
  for (const s of wanted) {
    const was = before.get(`${s.volunteerId}:${s.eventId}`);
    // A later answer can add a team. Once the events are on someone's record, that is theirs to correct.
    if (was && was.role !== s.role && !owners.get(s.volunteerId)) await db.update(pastVolunteerSeats).set({ role: s.role }).where(eq(pastVolunteerSeats.id, was.id));
  }

  let accounts = 0;
  let accountEvents = 0;
  const count = (n: number) => {
    accounts += Number(n > 0);
    accountEvents += n;
  };
  for (const { id, userId } of rows) {
    if (userId) count(await addForClaimed(db, { userId, branchId }, fresh.filter((s) => s.volunteerId === id)));
  }
  const members = await db
    .selectDistinct({ id: users.id })
    .from(users)
    .innerJoin(roleAssignments, eq(roleAssignments.userId, users.id))
    .where(and(eq(roleAssignments.branchId, branchId), isNotNull(users.emailVerifiedAt), eq(users.isOwner, false)));
  for (const m of members) count(await claimWithin(db, m.id));

  const [{ withoutKeys }] = await db
    .select({ withoutKeys: sql<number>`count(*)::int` })
    .from(pastVolunteers)
    .where(and(eq(pastVolunteers.branchId, branchId), isNull(pastVolunteers.userId), sql`cardinality(${pastVolunteers.emails}) + cardinality(${pastVolunteers.studentIds}) + cardinality(${pastVolunteers.memberNumbers}) = 0`));
  return {
    answers: answers.length,
    repeated: answers.length - wanted.length,
    people: { all: people.length, added, known: people.length - added },
    sharedKeys,
    withoutKeys,
    seats: { added: fresh.length, known: wanted.length - fresh.length },
    events: report,
    accounts,
    accountEvents,
  };
}
