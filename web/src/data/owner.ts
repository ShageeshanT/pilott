import { and, asc, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ieeeMembers, memberImports, studentBranches, users, type MembershipStatus } from "@/db/schema";
import { isUuid, safeId } from "@/lib/ids";
import { publicUserColumns } from "./people";

export async function platformStats() {
  const db = await getDb();
  const [branches] = await db.select({ n: count() }).from(studentBranches);
  const [roster] = await db
    .select({
      total: count(),
      paid: sql<number>`count(*) filter (where ${ieeeMembers.status} = 'active')::int`,
      unpaid: sql<number>`count(*) filter (where ${ieeeMembers.status} in ('arrears','inactive'))::int`,
      unmatched: sql<number>`count(*) filter (where ${ieeeMembers.branchId} is null)::int`,
    })
    .from(ieeeMembers);
  const [accounts] = await db
    .select({ total: count(), verified: sql<number>`count(*) filter (where ${users.verifiedAt} is not null)::int` })
    .from(users);
  const [lastImport] = await db
    .select()
    .from(memberImports)
    .where(eq(memberImports.status, "completed"))
    .orderBy(desc(memberImports.completedAt))
    .limit(1);
  return { branches: branches.n, roster, accounts, lastImport: lastImport ?? null };
}

export async function listImports(limit = 20) {
  const db = await getDb();
  return db
    .select({ imp: memberImports, uploader: publicUserColumns })
    .from(memberImports)
    .leftJoin(users, eq(users.id, memberImports.uploadedById))
    .orderBy(desc(memberImports.createdAt))
    .limit(limit);
}

export async function getImport(id: string) {
  if (!isUuid(id)) return null;
  const db = await getDb();
  const [row] = await db.select().from(memberImports).where(eq(memberImports.id, id)).limit(1);
  return row ?? null;
}

export type RegistryFilter = { status?: MembershipStatus | null; branchId?: string | "unmatched" | null; q?: string | null; page?: number };
const PAGE = 50;

export async function listRegistry(filter: RegistryFilter) {
  const db = await getDb();
  const conds = [];
  if (filter.status) conds.push(eq(ieeeMembers.status, filter.status));
  if (filter.branchId === "unmatched") conds.push(isNull(ieeeMembers.branchId));
  else if (filter.branchId) conds.push(eq(ieeeMembers.branchId, safeId(filter.branchId)));
  if (filter.q) {
    const q = `%${filter.q}%`;
    conds.push(
      or(
        ilike(ieeeMembers.memberNumber, q),
        ilike(sql`concat_ws(' ', ${ieeeMembers.firstName}, ${ieeeMembers.lastName})`, q),
        ilike(ieeeMembers.email, q),
      )!,
    );
  }
  const where = conds.length ? and(...conds) : undefined;
  const page = Math.max(0, filter.page ?? 0);
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ member: ieeeMembers, branchName: studentBranches.name, branchSlug: studentBranches.slug, account: publicUserColumns })
      .from(ieeeMembers)
      .leftJoin(studentBranches, eq(studentBranches.id, ieeeMembers.branchId))
      .leftJoin(users, eq(users.ieeeMemberId, ieeeMembers.id))
      .where(where)
      .orderBy(asc(ieeeMembers.lastName), asc(ieeeMembers.firstName))
      .limit(PAGE)
      .offset(page * PAGE),
    db.select({ total: count() }).from(ieeeMembers).where(where),
  ]);
  return { rows, total, page, pageSize: PAGE, pages: Math.max(1, Math.ceil(total / PAGE)) };
}
