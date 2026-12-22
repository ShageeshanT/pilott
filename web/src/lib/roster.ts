import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";
import { ieeeMembers, studentBranches, users, type IeeeMember } from "@/db/schema";
import { cleanMemberNumber, graduationYearOf, readRow, type ColumnMapping } from "./csv";
import { translateSocieties } from "./constants";
import { claimPastVolunteering } from "./past-volunteering";

export type BranchMatcher = { branchId: string; code: string | null; needles: string[] };

export function buildBranchMatchers(
  branches: { id: string; name: string; university: string | null; ieeeCode: string | null; registryMatch: string | null }[],
): BranchMatcher[] {
  return branches.map((b) => {
    const needles = new Set<string>();
    if (b.university) needles.add(b.university.toLowerCase());
    for (const alias of (b.registryMatch ?? "").split(",")) {
      const a = alias.trim().toLowerCase();
      if (a.length >= 3) needles.add(a);
    }
    return { branchId: b.id, code: b.ieeeCode?.trim().toLowerCase() || null, needles: [...needles] };
  });
}

export function resolveBranch(
  matchers: BranchMatcher[],
  r: { studentBranchCode: string | null; studentBranchName: string | null; university: string | null },
) {
  const code = r.studentBranchCode?.trim().toLowerCase();
  if (code) {
    const hit = matchers.find((m) => m.code && m.code === code);
    if (hit) return hit.branchId;
  }
  const hay = [r.studentBranchName, r.university].filter(Boolean).join(" | ").toLowerCase();
  if (!hay) return null;
  // Longest needle wins so "Sri Lanka Institute of Information Technology" beats "SLIIT".
  let best: { id: string; len: number } | null = null;
  for (const m of matchers) {
    for (const n of m.needles) {
      if (hay.includes(n) && (!best || n.length > best.len)) best = { id: m.branchId, len: n.length };
    }
  }
  return best?.id ?? null;
}

export type ImportResult = {
  inserted: number;
  updated: number;
  skipped: number;
  errors: string[];
  linkedAccounts: number;
  /** Paid members who are not on this list any more, and show as unpaid from now on. */
  nowUnpaid: number;
};

/** The branch's members who stand as paid but are not among these numbers, and how many paid ones there are. */
async function paidButNotOn(db: Db, branchId: string, numbers: Set<string>) {
  const paid = await db
    .select({ id: ieeeMembers.id, memberNumber: ieeeMembers.memberNumber })
    .from(ieeeMembers)
    .where(and(eq(ieeeMembers.branchId, branchId), eq(ieeeMembers.status, "active")));
  return { missing: paid.filter((m) => !numbers.has(m.memberNumber)).map((m) => m.id), paid: paid.length };
}

/** For the review page: how many paid members a list leaves out. Null while it is not known which column has the numbers. */
export async function countLeftOut(db: Db, branchId: string, rows: Record<string, string>[], memberNumberColumn: string | null | undefined) {
  if (!memberNumberColumn) return null;
  const { missing, paid } = await paidButNotOn(db, branchId, new Set(rows.map((r) => cleanMemberNumber(r[memberNumberColumn]))));
  return { missing: missing.length, paid };
}

/**
 * Upsert roster rows by member number. Shared by the owner's upload flow and the first-boot seed.
 * `branchId` is the fallback for rows that cannot be matched by IEEE code or name aliases.
 *
 * `fullList` says this is everyone in that branch. Whoever is not on it is kept, with everything they
 * have, but no longer shows as paid: IEEE leaves people out once their membership has run out.
 */
export async function importRoster(
  db: Db,
  rows: Record<string, string>[],
  mapping: ColumnMapping,
  opts: { importId?: string | null; branchId?: string | null; fullList?: boolean } = {},
): Promise<ImportResult> {
  const branches = await db.select().from(studentBranches);
  const matchers = buildBranchMatchers(branches);

  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  const errors: string[] = [];
  const now = new Date();
  const seen = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const r = readRow(rows[i], mapping);
    if (!r.memberNumber) {
      skipped++;
      if (errors.length < 50) errors.push(`Row ${i + 2}: missing member number`);
      continue;
    }
    if (seen.has(r.memberNumber)) {
      skipped++;
      if (errors.length < 50) errors.push(`Row ${i + 2}: duplicate member number ${r.memberNumber}`);
      continue;
    }
    seen.add(r.memberNumber);
    const branchId = resolveBranch(matchers, r) ?? opts.branchId ?? null;
    const values = {
      memberNumber: r.memberNumber,
      email: r.email,
      firstName: r.firstName,
      lastName: r.lastName,
      grade: r.grade,
      status: r.status,
      statusRaw: r.statusRaw,
      paidThrough: r.paidThrough,
      region: r.region,
      section: r.section,
      studentBranchName: r.studentBranchName,
      studentBranchCode: r.studentBranchCode,
      university: r.university,
      program: r.program,
      degree: r.degree,
      graduationDate: r.graduationDate,
      fieldOfStudy: r.fieldOfStudy,
      studentType: r.studentType,
      societies: translateSocieties(r.societies),
      // The export also has home addresses, phone numbers and gender. Only the columns above are kept,
      // and what an earlier import kept is cleared.
      raw: null,
      branchId,
      lastImportId: opts.importId ?? null,
      lastSeenAt: now,
      updatedAt: now,
    };
    const res = await db
      .insert(ieeeMembers)
      .values({ ...values, firstImportId: opts.importId ?? null })
      .onConflictDoUpdate({ target: ieeeMembers.memberNumber, set: values })
      .returning({ inserted: sql<boolean>`(xmax = 0)` });
    if (res[0]?.inserted) inserted++;
    else updated++;
  }

  let nowUnpaid = 0;
  // A list nobody could be read from says nothing about who is left out.
  if (opts.fullList && opts.branchId && seen.size) {
    const { missing } = await paidButNotOn(db, opts.branchId, seen);
    if (missing.length) await db.update(ieeeMembers).set({ status: "arrears", updatedAt: now }).where(inArray(ieeeMembers.id, missing));
    nowUnpaid = missing.length;
  }

  const linkedAccounts = await linkAccounts(db);
  await syncMemberStatus(db);
  return { inserted, updated, skipped, errors, linkedAccounts, nowUnpaid };
}

/** Re-attach unmatched roster rows to branches (after a branch is created or its aliases change). */
export async function relinkRosterToBranches() {
  const db = await getDb();
  const branches = await db.select().from(studentBranches);
  const matchers = buildBranchMatchers(branches);
  const unmatched = await db
    .select({
      id: ieeeMembers.id,
      studentBranchCode: ieeeMembers.studentBranchCode,
      studentBranchName: ieeeMembers.studentBranchName,
      university: ieeeMembers.university,
    })
    .from(ieeeMembers)
    .where(isNull(ieeeMembers.branchId));
  let n = 0;
  for (const m of unmatched) {
    const branchId = resolveBranch(matchers, m);
    if (branchId) {
      await db.update(ieeeMembers).set({ branchId }).where(eq(ieeeMembers.id, m.id));
      n++;
    }
  }
  return n;
}

/**
 * Link an account to its roster row: verified flag, paid status, and profile fields the
 * roster knows (programme, graduation year, university) when the person has not filled them in.
 */
export async function applyRosterToUser(db: Db, userId: string, member: IeeeMember) {
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u) return;
  await db
    .update(users)
    .set({
      ieeeMemberNumber: member.memberNumber,
      ieeeMemberId: member.id,
      verifiedAt: u.verifiedAt ?? new Date(),
      memberStatus: member.status,
      degreeProgram: u.degreeProgram ?? member.program ?? null,
      graduationYear: u.graduationYear ?? graduationYearOf(member.graduationDate),
      university: u.university ?? member.university ?? null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));
}

/**
 * After a roster import: link accounts that are not linked yet but now appear in the roster,
 * either by their confirmed email or by the member number they typed plus the same email.
 * Unconfirmed sign-ups are never linked, and a roster row is only ever linked to one account.
 */
export async function linkAccounts(dbArg?: Db) {
  const db = dbArg ?? (await getDb());
  const taken = new Set(
    (await db.select({ id: users.ieeeMemberId }).from(users).where(isNotNull(users.ieeeMemberId))).map((r) => r.id),
  );
  const candidates = await db
    .select({ userId: users.id, member: ieeeMembers })
    .from(users)
    .innerJoin(ieeeMembers, sql`lower(${ieeeMembers.email}) = lower(${users.email})`)
    .where(and(isNull(users.ieeeMemberId), isNotNull(users.emailVerifiedAt)))
    .orderBy(sql`coalesce(${ieeeMembers.memberNumber} = ${users.ieeeMemberNumber}, false) desc`, sql`(${ieeeMembers.status} = 'active') desc`);
  const done = new Set<string>();
  for (const c of candidates) {
    if (done.has(c.userId) || taken.has(c.member.id)) continue;
    await applyRosterToUser(db, c.userId, c.member);
    done.add(c.userId);
    taken.add(c.member.id);
  }
  // The member number is proven now, and the volunteer form may know them by it.
  for (const userId of done) await claimPastVolunteering(db, userId);
  return done.size;
}

/** The roster rows under an address, paid ones first. Only for addresses their owner has proven. */
export async function findByEmail(db: Db, email: string) {
  return db
    .select()
    .from(ieeeMembers)
    .where(sql`lower(${ieeeMembers.email}) = ${email.toLowerCase()}`)
    .orderBy(sql`(${ieeeMembers.status} = 'active') desc`)
    .limit(5);
}

/**
 * Right after someone confirms their email: find them in the roster by that email, and put what they did
 * before Pilott on their record. Every way of signing up ends here.
 */
export async function linkByConfirmedEmail(db: Db, user: { id: string; email: string }) {
  const member = await matchConfirmedEmail(db, user);
  await claimPastVolunteering(db, user.id);
  return member;
}

async function matchConfirmedEmail(db: Db, user: { id: string; email: string }) {
  for (const m of await findByEmail(db, user.email)) {
    const [holder] = await db.select({ id: users.id }).from(users).where(eq(users.ieeeMemberId, m.id)).limit(1);
    if (holder && holder.id !== user.id) continue;
    await applyRosterToUser(db, user.id, m);
    return m;
  }
  return null;
}

export type NumberLinkResult = { status: "linked"; member: IeeeMember } | { status: "not-found" | "other-email" | "taken" };

/**
 * Link by a member number the person typed. The number alone proves nothing (it is printed on
 * cards and lists), so the roster must have it under this account's confirmed email. A number
 * that is not on the roster yet is kept, and the next import links it if the email matches.
 */
export async function linkByMemberNumber(db: Db, user: { id: string; email: string }, memberNumber: string): Promise<NumberLinkResult> {
  const [m] = await db.select().from(ieeeMembers).where(eq(ieeeMembers.memberNumber, memberNumber)).limit(1);
  if (!m) {
    await db.update(users).set({ ieeeMemberNumber: memberNumber, updatedAt: new Date() }).where(eq(users.id, user.id));
    return { status: "not-found" };
  }
  if (!m.email || m.email.toLowerCase() !== user.email.toLowerCase()) return { status: "other-email" };
  const [holder] = await db.select({ id: users.id }).from(users).where(eq(users.ieeeMemberId, m.id)).limit(1);
  if (holder && holder.id !== user.id) return { status: "taken" };
  await applyRosterToUser(db, user.id, m);
  await claimPastVolunteering(db, user.id);
  return { status: "linked", member: m };
}

/** Copy the roster status onto every linked account (paid / unpaid can change with each weekly import). */
export async function syncMemberStatus(dbArg?: Db) {
  const db = dbArg ?? (await getDb());
  await db.execute(
    sql`update ${users} set member_status = m.status, updated_at = now() from ${ieeeMembers} m where ${users}.ieee_member_id = m.id and ${users}.member_status is distinct from m.status`,
  );
}
