import { and, asc, count, countDistinct, eq, gte, inArray, ne, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { chapters, events, ieeeMembers, roleAssignments, studentBranches, tasks, users } from "@/db/schema";

export async function listBranches() {
  const db = await getDb();
  return db.select().from(studentBranches).orderBy(asc(studentBranches.name));
}

export async function getBranchBySlug(slug: string) {
  const db = await getDb();
  const [row] = await db.select().from(studentBranches).where(eq(studentBranches.slug, slug)).limit(1);
  return row ?? null;
}

export async function getBranchById(id: string) {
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
  const [roster] = await db
    .select({
      total: count(),
      paid: sql<number>`count(*) filter (where ${ieeeMembers.status} = 'active')::int`,
      unpaid: sql<number>`count(*) filter (where ${ieeeMembers.status} in ('arrears','inactive'))::int`,
    })
    .from(ieeeMembers)
    .where(eq(ieeeMembers.branchId, branchId));

  const [accounts] = await db
    .select({
      total: countDistinct(roleAssignments.userId),
      verified: sql<number>`count(distinct ${roleAssignments.userId}) filter (where ${users.verifiedAt} is not null)::int`,
    })
    .from(roleAssignments)
    .innerJoin(users, eq(users.id, roleAssignments.userId))
    .where(eq(roleAssignments.branchId, branchId));

  const [chapterRow] = await db.select({ n: count() }).from(chapters).where(eq(chapters.branchId, branchId));
  const [upcoming] = await db
    .select({ n: count() })
    .from(events)
    .where(and(eq(events.branchId, branchId), gte(events.startsAt, new Date()), inArray(events.status, ["approved", "planning", "scheduled"])));
  const [openTasks] = await db
    .select({ n: count() })
    .from(tasks)
    .where(and(eq(tasks.branchId, branchId), ne(tasks.status, "done")));
  const [proposed] = await db
    .select({ n: count() })
    .from(events)
    .where(and(eq(events.branchId, branchId), eq(events.status, "proposed")));

  return {
    roster: { total: roster?.total ?? 0, paid: roster?.paid ?? 0, unpaid: roster?.unpaid ?? 0 },
    accounts: { total: accounts?.total ?? 0, verified: accounts?.verified ?? 0 },
    chapters: chapterRow?.n ?? 0,
    upcomingEvents: upcoming?.n ?? 0,
    proposedEvents: proposed?.n ?? 0,
    openTasks: openTasks?.n ?? 0,
  };
}
