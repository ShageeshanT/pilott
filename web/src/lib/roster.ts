import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";
import { ieeeMembers, studentBranches, users, type IeeeMember } from "@/db/schema";
import { graduationYearOf, readRow, type ColumnMapping } from "./csv";
import { translateSocieties } from "./constants";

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

export type ImportResult = { inserted: number; updated: number; skipped: number; errors: string[]; linkedAccounts: number };

/**
 * Upsert roster rows by member number. Shared by the owner's upload flow and the first-boot seed.
 * `branchId` is the fallback for rows that cannot be matched by IEEE code or name aliases.
 */
export async function importRoster(
  db: Db,
  rows: Record<string, string>[],
  mapping: ColumnMapping,
  opts: { importId?: string | null; branchId?: string | null; keepRaw?: boolean } = {},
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
    let raw: Record<string, string> | null = null;
    if (opts.keepRaw) {
      raw = {};
      for (const [k, v] of Object.entries(rows[i])) if (typeof v === "string" && v.trim()) raw[k] = v.trim();
    }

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
      raw,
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

  const linkedAccounts = await linkAccounts(db);
  await syncMemberStatus(db);
  return { inserted, updated, skipped, errors, linkedAccounts };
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

/** Users who typed a member number that now appears in the roster with the same email get verified. */
export async function linkAccounts(dbArg?: Db) {
  const db = dbArg ?? (await getDb());
  const candidates = await db
    .select({ userId: users.id, member: ieeeMembers })
    .from(users)
    .innerJoin(
      ieeeMembers,
      and(eq(ieeeMembers.memberNumber, users.ieeeMemberNumber), sql`lower(${ieeeMembers.email}) = lower(${users.email})`),
    )
    .where(isNull(users.ieeeMemberId));
  for (const c of candidates) await applyRosterToUser(db, c.userId, c.member);
  return candidates.length;
}

/** Copy the roster status onto every linked account (paid / unpaid can change with each weekly import). */
export async function syncMemberStatus(dbArg?: Db) {
  const db = dbArg ?? (await getDb());
  await db.execute(
    sql`update ${users} set member_status = m.status, updated_at = now() from ${ieeeMembers} m where ${users}.ieee_member_id = m.id and ${users}.member_status is distinct from m.status`,
  );
}
