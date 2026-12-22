import { cache } from "react";
import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { chapters, events, ieeeMembers, roleAssignments, studentBranches, tasks, users } from "@/db/schema";
import { isUuid } from "@/lib/ids";

export async function listBranches() {
  const db = await getDb();
  return db.select().from(studentBranches).orderBy(asc(studentBranches.name));
}

/** Cached per request: the layout and the page both ask for it. */
export const getBranchBySlug = cache(async (slug: string) => {
  const db = await getDb();
  const [row] = await db.select().from(studentBranches).where(eq(studentBranches.slug, slug)).limit(1);
  return row ?? null;
});

export async function getBranchById(id: string) {
  if (!isUuid(id)) return null;
  const db = await getDb();
  const [row] = await db.select().from(studentBranches).where(eq(studentBranches.id, id)).limit(1);
  return row ?? null;
}

export async function listBranchesWithStats() {
  const db = await getDb();
  // In a single-table select Drizzle renders columns inside sql`` unqualified, so the
  // correlated outer reference must be spelled out or it resolves to the inner table.
  const sbId = sql`${studentBranches}.${sql.identifier("id")}`;
  const rows = await db
    .select({
      branch: studentBranches,
      chapterCount: sql<number>`(select count(*)::int from ${chapters} where ${chapters.branchId} = ${sbId})`,
      accountCount: sql<number>`(select count(distinct ${roleAssignments.userId})::int from ${roleAssignments} where ${roleAssignments.branchId} = ${sbId})`,
      rosterCount: sql<number>`(select count(*)::int from ${ieeeMembers} where ${ieeeMembers.branchId} = ${sbId})`,
      paidCount: sql<number>`(select count(*)::int from ${ieeeMembers} where ${ieeeMembers.branchId} = ${sbId} and ${ieeeMembers.status} = 'active')`,
      adminCount: sql<number>`(select count(*)::int from ${roleAssignments} where ${roleAssignments.scopeType} = 'branch' and ${roleAssignments.scopeId} = ${sbId} and ${roleAssignments.role} = 'excom')`,
    })
    .from(studentBranches)
    .orderBy(asc(studentBranches.name));
  return rows;
}

export async function branchStats(branchId: string) {
  const db = await getDb();
  // One statement. The local database runs a single connection, so six counts in a row wait on each other.
  const sbId = sql`${studentBranches}.${sql.identifier("id")}`;
  const [row] = await db
    .select({
      rosterTotal: sql<number>`(select count(*)::int from ${ieeeMembers} where ${ieeeMembers.branchId} = ${sbId})`,
      rosterPaid: sql<number>`(select count(*)::int from ${ieeeMembers} where ${ieeeMembers.branchId} = ${sbId} and ${ieeeMembers.status} = 'active')`,
      rosterUnpaid: sql<number>`(select count(*)::int from ${ieeeMembers} where ${ieeeMembers.branchId} = ${sbId} and ${ieeeMembers.status} in ('arrears','inactive'))`,
      accountsTotal: sql<number>`(select count(distinct ${roleAssignments.userId})::int from ${roleAssignments} where ${roleAssignments.branchId} = ${sbId})`,
      accountsVerified: sql<number>`(select count(distinct ra.user_id)::int from ${roleAssignments} ra join ${users} u on u.id = ra.user_id where ra.branch_id = ${sbId} and u.verified_at is not null)`,
      chapters: sql<number>`(select count(*)::int from ${chapters} where ${chapters.branchId} = ${sbId})`,
      upcomingEvents: sql<number>`(select count(*)::int from ${events} where ${events.branchId} = ${sbId} and ${events.startsAt} >= now() and ${events.status} in ('approved','planning','scheduled'))`,
      openTasks: sql<number>`(select count(*)::int from ${tasks} where ${tasks.branchId} = ${sbId} and ${tasks.status} <> 'done')`,
      proposedEvents: sql<number>`(select count(*)::int from ${events} where ${events.branchId} = ${sbId} and ${events.status} = 'proposed')`,
    })
    .from(studentBranches)
    .where(eq(studentBranches.id, branchId));

  return {
    roster: { total: row?.rosterTotal ?? 0, paid: row?.rosterPaid ?? 0, unpaid: row?.rosterUnpaid ?? 0 },
    accounts: { total: row?.accountsTotal ?? 0, verified: row?.accountsVerified ?? 0 },
    chapters: row?.chapters ?? 0,
    upcomingEvents: row?.upcomingEvents ?? 0,
    proposedEvents: row?.proposedEvents ?? 0,
    openTasks: row?.openTasks ?? 0,
  };
}
