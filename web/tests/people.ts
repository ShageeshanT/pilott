import fs from "node:fs";
import path from "node:path";
import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "../src/db/client";
import { chapterCatalog, chapters, events, eventVolunteers, ieeeMembers, roleAssignments, studentBranches, users } from "../src/db/schema";
import { readPastEvents, type PastEvents } from "../src/lib/past-events";
import { cleanEmail, cleanFormNumber, cleanStudentId, type FormAnswer } from "../src/lib/volunteer-form";

/** Made-up people only. The events are the real ones. */

export const fileText = fs.readFileSync(path.join(import.meta.dirname, "../scripts/past-events.json"), "utf8");
export const theFile = ((): PastEvents => {
  const read = readPastEvents(JSON.parse(fileText));
  if ("problem" in read) throw new Error(read.problem);
  return read.file;
})();

export async function bootstrapLike(db: Db) {
  const catalog = await db
    .insert(chapterCatalog)
    .values(["CS", "RAS", "IAS", "PES"].map((code) => ({ code, name: code })))
    .returning();
  const [branch] = await db.insert(studentBranches).values({ name: "Test Branch", slug: "test" }).returning();
  // No EMBS chapter, so the script has one to miss.
  await db.insert(chapters).values(catalog.map((c) => ({ branchId: branch.id, catalogId: c.id, name: `IEEE ${c.code}`, slug: c.code.toLowerCase() })));
}

export async function branchOf(db: Db) {
  const [b] = await db.select().from(studentBranches).where(eq(studentBranches.slug, "test"));
  return b;
}

type Account = { email: string; name: string; confirmed?: boolean; owner?: boolean; inBranch?: boolean; phone?: string | null; programme?: string | null; typedNumber?: string };

let n = 0;
export async function account(db: Db, a: Account) {
  const [firstName, ...rest] = a.name.split(" ");
  const [u] = await db
    .insert(users)
    .values({
      email: a.email,
      firstName,
      lastName: rest.join(" "),
      handle: `person-${++n}`,
      emailVerifiedAt: a.confirmed === false ? null : new Date(),
      isOwner: a.owner ?? false,
      phone: a.phone ?? null,
      degreeProgram: a.programme ?? null,
      ieeeMemberNumber: a.typedNumber ?? null,
    })
    .returning();
  if (a.inBranch !== false) {
    const b = await branchOf(db);
    await db.insert(roleAssignments).values({ userId: u.id, scopeType: "branch", scopeId: b.id, branchId: b.id, role: a.owner ? "owner" : "volunteer" });
  }
  return u;
}

export async function onRoster(db: Db, memberNumber: string, email: string, name: string) {
  const [firstName, ...rest] = name.split(" ");
  const [m] = await db.insert(ieeeMembers).values({ memberNumber, email, firstName, lastName: rest.join(" "), status: "active" }).returning();
  return m;
}

export function answer(a: { name: string; event?: string; email?: string; id?: string; number?: string; team?: string; role?: string; phone?: string; faculty?: string; at?: string }): FormAnswer {
  const list = (v: string | null) => (v ? [v] : []);
  return {
    at: new Date(a.at ?? "2025-11-02T04:00:00Z"),
    name: a.name,
    emails: list(cleanEmail(a.email)),
    studentIds: list(cleanStudentId(a.id)),
    memberNumbers: list(cleanFormNumber(a.number)),
    phone: a.phone ?? null,
    faculty: a.faculty ?? null,
    event: a.event ?? "TransitionX",
    team: a.team ?? "Finance",
    role: a.role ?? "Member",
  };
}

/** What stands on someone's record, as "event: role". */
export async function recordOf(db: Db, userId: string) {
  const rows = await db
    .select({ title: events.title, role: eventVolunteers.role })
    .from(eventVolunteers)
    .innerJoin(events, eq(events.id, eventVolunteers.eventId))
    .where(and(eq(eventVolunteers.userId, userId), inArray(eventVolunteers.status, ["registered"])));
  return rows.map((r) => `${r.title}: ${r.role}`).sort();
}
