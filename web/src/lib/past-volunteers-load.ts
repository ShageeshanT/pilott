import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { chapterCatalog, chapters, eventChapters, events, pastVolunteers, pastVolunteerSeats, roleAssignments, users } from "@/db/schema";
import { DONE_EVENT_STATUSES } from "./constants";
import { addForClaimed, claimWithin } from "./past-volunteering";
import { dropShared, groupPeople, hasKeys, mergeKeys, samePerson, titleKey, type FormAnswer, type FormPerson } from "./volunteer-form";

/** Loads the answers of the volunteer form. Used by scripts/import-past-volunteers.ts only. */

/** Which chapter ran each event, by its code in the chapter catalog. Null: the Student Branch itself. */
const RUN_BY: Record<string, string | null> = {
  "IEEE Day/Tessera": null,
  TransitionX: null,
  LegacIEEE: null,
  "IEEE IAS SLIIT Editorial": "IAS",
  "Path to Internship 2026": "IAS",
  Industry360: "IAS",
  "IAS Odyssey": "IAS",
  Techpulse: "IAS",
  IndustryCast: "IAS",
  Solace: "IAS",
  "Leadspring 2.0": "IAS",
  "IEEE RAS SLIIT Magazine Team": "RAS",
  "EmbedX 2.0": "RAS",
  "Battle Arena": "RAS",
  "Electroverse 2.0": "RAS",
  "Lumora 2.0": "PES",
  "Cybershield 5.0": "CS",
  "SLIITXtreme 5.0": "CS",
  "CellSpell 2.0": "EMBS",
};
const RUN_BY_TITLE = new Map(Object.entries(RUN_BY).map(([title, code]) => [titleKey(title), code]));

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
  events: { title: string; people: number; state: "new" | "already there" | "already there, not finished"; chapter: string | null; note: string | null }[];
  /** Accounts that got events now. */
  accounts: number;
  accountEvents: number;
};

async function loadEvents(db: Db, branchId: string, people: FormPerson[], answers: FormAnswer[]) {
  const here = await db.select({ id: events.id, title: events.title, status: events.status }).from(events).where(eq(events.branchId, branchId)).orderBy(events.createdAt);
  const byTitle = new Map<string, (typeof here)[number]>();
  for (const e of here) if (!byTitle.has(titleKey(e.title))) byTitle.set(titleKey(e.title), e);
  const chapterRows = await db
    .select({ id: chapters.id, code: chapterCatalog.code })
    .from(chapters)
    .innerJoin(chapterCatalog, eq(chapterCatalog.id, chapters.catalogId))
    .where(eq(chapters.branchId, branchId));

  const ids = new Map<string, string>();
  const report: LoadReport["events"] = [];
  const titles = new Map(answers.toReversed().map((a) => [titleKey(a.event), a.event]));
  for (const [key, title] of titles) {
    const onIt = people.filter((p) => p.seats.some((s) => titleKey(s.event) === key)).length;
    const code = RUN_BY_TITLE.get(key);
    const chapter = code ? (chapterRows.find((c) => c.code === code) ?? null) : null;
    const known = byTitle.get(key);
    if (known) {
      // Someone may have corrected it since, so an event that is there already stays as it is.
      ids.set(key, known.id);
      report.push({ title, people: onIt, state: DONE_EVENT_STATUSES.includes(known.status) ? "already there" : "already there, not finished", chapter: null, note: null });
      continue;
    }
    // Lists and reports go by this while the event has no date of its own.
    const first = answers.filter((a) => titleKey(a.event) === key && a.at).map((a) => a.at!.getTime());
    const [made] = await db
      .insert(events)
      .values({ branchId, title, type: "other", status: "completed", chapterId: chapter?.id ?? null, ...(first.length ? { createdAt: new Date(Math.min(...first)) } : {}) })
      .returning({ id: events.id });
    if (chapter) await db.insert(eventChapters).values({ eventId: made.id, chapterId: chapter.id });
    ids.set(key, made.id);
    const note = code === undefined ? "not in the chapter table, so it counts as a Student Branch event" : code && !chapter ? `the branch has no ${code} chapter in Pilott, so none is set` : null;
    report.push({ title, people: onIt, state: "new", chapter: chapter?.code ?? null, note });
  }
  return { ids, report };
}

/**
 * Loads everything, and then hands their events to the people who already have an account. Run it inside
 * a transaction. Running it again only adds what is new.
 */
export async function loadPastVolunteers(db: Db, branchId: string, answers: FormAnswer[]): Promise<LoadReport> {
  const people = groupPeople(answers);
  const { ids, report } = await loadEvents(db, branchId, people, answers);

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
