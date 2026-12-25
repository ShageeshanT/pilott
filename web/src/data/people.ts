import { and, asc, count, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  chapters,
  events,
  ieeeMembers,
  roleAssignments,
  studentBranches,
  tasks,
  teams,
  users,
  type IeeeMember,
  type RoleAssignment,
  type User,
} from "@/db/schema";
import { roleKey, type RoleKey } from "@/lib/constants";
import { rankOf } from "@/lib/permissions";

export type PublicUser = Pick<User, "id" | "firstName" | "lastName" | "handle" | "avatarUrl" | "email" | "headline" | "verifiedAt" | "memberStatus">;

export const publicUserColumns = {
  id: users.id,
  firstName: users.firstName,
  lastName: users.lastName,
  handle: users.handle,
  avatarUrl: users.avatarUrl,
  email: users.email,
  headline: users.headline,
  verifiedAt: users.verifiedAt,
  memberStatus: users.memberStatus,
};

export type NamedRole = RoleAssignment & { scopeName: string | null; scopeSlug: string | null };

export type PersonRow = {
  user: PublicUser & Pick<User, "university" | "degreeProgram" | "graduationYear" | "ieeeMemberNumber" | "createdAt">;
  member: IeeeMember | null;
  roles: NamedRole[];
  /** The most senior thing this person is in the branch, for the badge on their card. */
  headline: RoleKey;
};

/** Everyone holding any role inside a branch, with roster status and named role scopes. */
export async function listBranchPeople(branchId: string): Promise<PersonRow[]> {
  const db = await getDb();
  const rows = await db
    .select({
      user: {
        ...publicUserColumns,
        university: users.university,
        degreeProgram: users.degreeProgram,
        graduationYear: users.graduationYear,
        ieeeMemberNumber: users.ieeeMemberNumber,
        createdAt: users.createdAt,
      },
      role: roleAssignments,
      member: ieeeMembers,
    })
    .from(roleAssignments)
    .innerJoin(users, eq(users.id, roleAssignments.userId))
    .leftJoin(ieeeMembers, eq(ieeeMembers.id, users.ieeeMemberId))
    .where(eq(roleAssignments.branchId, branchId))
    .orderBy(asc(users.firstName), asc(users.lastName));

  const [chapterRows, teamRows, eventRows] = await Promise.all([
    db.select({ id: chapters.id, name: chapters.name, slug: chapters.slug }).from(chapters).where(eq(chapters.branchId, branchId)),
    db.select({ id: teams.id, name: teams.name }).from(teams).where(eq(teams.branchId, branchId)),
    db.select({ id: events.id, title: events.title }).from(events).where(eq(events.branchId, branchId)),
  ]);
  const chapterMap = new Map(chapterRows.map((c) => [c.id, c]));
  const teamMap = new Map(teamRows.map((t) => [t.id, t]));
  const eventMap = new Map(eventRows.map((e) => [e.id, e]));

  const byUser = new Map<string, PersonRow>();
  for (const r of rows) {
    let entry = byUser.get(r.user.id);
    if (!entry) {
      entry = { user: r.user, member: r.member, roles: [], headline: roleKey(r.role) };
      byUser.set(r.user.id, entry);
    }
    const named: NamedRole = { ...r.role, scopeName: null, scopeSlug: null };
    if (r.role.scopeType === "chapter" && r.role.scopeId) {
      const c = chapterMap.get(r.role.scopeId);
      named.scopeName = c?.name ?? null;
      named.scopeSlug = c?.slug ?? null;
    } else if (r.role.scopeType === "team" && r.role.scopeId) {
      named.scopeName = teamMap.get(r.role.scopeId)?.name ?? null;
    } else if (r.role.scopeType === "event" && r.role.scopeId) {
      named.scopeName = eventMap.get(r.role.scopeId)?.title ?? null;
    }
    entry.roles.push(named);
  }
  for (const entry of byUser.values()) {
    const top = entry.roles.reduce((best, r) => (rankOf(r) > rankOf(best) ? r : best), entry.roles[0]);
    entry.headline = roleKey(top);
  }
  return [...byUser.values()];
}

export type RosterRow = { member: IeeeMember; account: PublicUser | null };
const ROSTER_PAGE = 50;

export async function listBranchRoster(
  branchId: string,
  filter: { status?: "active" | "arrears" | "inactive" | "unknown" | null; q?: string | null; page?: number } = {},
) {
  const db = await getDb();
  const conds = [eq(ieeeMembers.branchId, branchId)];
  if (filter.status) conds.push(eq(ieeeMembers.status, filter.status));
  if (filter.q) {
    const q = `%${filter.q}%`;
    conds.push(
      or(
        ilike(ieeeMembers.memberNumber, q),
        ilike(sql`concat_ws(' ', ${ieeeMembers.firstName}, ${ieeeMembers.lastName})`, q),
        ilike(ieeeMembers.email, q),
        ilike(ieeeMembers.program, q),
      )!,
    );
  }
  const where = and(...conds);
  const page = Math.max(0, filter.page ?? 0);
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ member: ieeeMembers, account: publicUserColumns })
      .from(ieeeMembers)
      .leftJoin(users, eq(users.ieeeMemberId, ieeeMembers.id))
      .where(where)
      .orderBy(asc(ieeeMembers.lastName), asc(ieeeMembers.firstName))
      .limit(ROSTER_PAGE)
      .offset(page * ROSTER_PAGE),
    db.select({ total: count() }).from(ieeeMembers).where(where),
  ]);
  return { rows: rows as RosterRow[], total, page, pageSize: ROSTER_PAGE, pages: Math.max(1, Math.ceil(total / ROSTER_PAGE)) };
}

export async function findUserByEmail(email: string) {
  const db = await getDb();
  const [row] = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  return row ?? null;
}

export async function getUserById(id: string) {
  const db = await getDb();
  const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return row ?? null;
}

/** Resolve a profile URL segment: a user id or an @handle. */
export async function getUserByIdOrHandle(idOrHandle: string) {
  const db = await getDb();
  const key = idOrHandle.replace(/^@/, "");
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key);
  const [row] = await db
    .select()
    .from(users)
    .where(isUuid ? eq(users.id, key) : eq(users.handle, key.toLowerCase()))
    .limit(1);
  return row ?? null;
}

export type ProfileRole = RoleAssignment & { scopeName: string | null; branchSlug: string | null; href: string | null };

export async function getUserProfile(idOrHandle: string) {
  const db = await getDb();
  const user = await getUserByIdOrHandle(idOrHandle);
  if (!user) return null;
  const member = user.ieeeMemberId
    ? ((await db.select().from(ieeeMembers).where(eq(ieeeMembers.id, user.ieeeMemberId)).limit(1))[0] ?? null)
    : null;
  const roles = await db.select().from(roleAssignments).where(eq(roleAssignments.userId, user.id)).orderBy(desc(roleAssignments.createdAt));

  const branchIds = [...new Set(roles.map((r) => r.branchId).filter((x): x is string => !!x))];
  const chapterIds = roles.filter((r) => r.scopeType === "chapter" && r.scopeId).map((r) => r.scopeId!);
  const teamIds = roles.filter((r) => r.scopeType === "team" && r.scopeId).map((r) => r.scopeId!);
  const eventIds = roles.filter((r) => r.scopeType === "event" && r.scopeId).map((r) => r.scopeId!);

  const [branchRows, chapterRows, teamRows, eventRows, led, taskStats] = await Promise.all([
    branchIds.length ? db.select().from(studentBranches).where(inArray(studentBranches.id, branchIds)) : [],
    chapterIds.length ? db.select().from(chapters).where(inArray(chapters.id, chapterIds)) : [],
    teamIds.length ? db.select().from(teams).where(inArray(teams.id, teamIds)) : [],
    eventIds.length ? db.select({ id: events.id, title: events.title }).from(events).where(inArray(events.id, eventIds)) : [],
    db
      .select({ id: events.id, title: events.title, status: events.status, type: events.type, startsAt: events.startsAt, branchId: events.branchId })
      .from(events)
      .where(eq(events.leadUserId, user.id))
      .orderBy(desc(events.startsAt))
      .limit(8),
    db
      .select({ status: tasks.status, n: count() })
      .from(tasks)
      .where(eq(tasks.assigneeUserId, user.id))
      .groupBy(tasks.status),
  ]);
  const branchMap = new Map(branchRows.map((b) => [b.id, b]));
  const chapterMap = new Map(chapterRows.map((c) => [c.id, c]));
  const teamMap = new Map(teamRows.map((t) => [t.id, t]));
  const eventMap = new Map(eventRows.map((e) => [e.id, e]));

  const named: ProfileRole[] = roles.map((r) => {
    const branch = r.branchId ? branchMap.get(r.branchId) : undefined;
    const slug = branch?.slug ?? null;
    if (r.scopeType === "branch") return { ...r, scopeName: branch?.name ?? null, branchSlug: slug, href: slug ? `/b/${slug}` : null };
    if (r.scopeType === "chapter") {
      const c = r.scopeId ? chapterMap.get(r.scopeId) : undefined;
      return { ...r, scopeName: c?.name ?? null, branchSlug: slug, href: slug && c ? `/b/${slug}/chapters/${c.slug}` : null };
    }
    if (r.scopeType === "team") {
      const t = r.scopeId ? teamMap.get(r.scopeId) : undefined;
      return { ...r, scopeName: t?.name ?? null, branchSlug: slug, href: slug && t ? `/b/${slug}/teams/${t.id}` : null };
    }
    if (r.scopeType === "event") {
      const e = r.scopeId ? eventMap.get(r.scopeId) : undefined;
      return { ...r, scopeName: e?.title ?? null, branchSlug: slug, href: slug && e ? `/b/${slug}/events/${e.id}` : null };
    }
    return { ...r, scopeName: "Platform", branchSlug: null, href: null };
  });

  const tasksDone = taskStats.find((t) => t.status === "done")?.n ?? 0;
  const tasksOpen = taskStats.filter((t) => t.status !== "done").reduce((a, t) => a + t.n, 0);

  return {
    user,
    member,
    roles: named,
    ledEvents: led.map((e) => ({ ...e, branchSlug: branchMap.get(e.branchId)?.slug ?? null })),
    branches: branchRows,
    stats: { tasksDone, tasksOpen, eventsLed: led.length, teams: teamRows.length },
  };
}

/** Small list for selects: everyone in the branch. `canChair` is SB/chapter ExCom or the branch account. */
export async function branchPeopleOptions(branchId: string) {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ id: users.id, firstName: users.firstName, lastName: users.lastName, email: users.email, avatarUrl: users.avatarUrl })
    .from(roleAssignments)
    .innerJoin(users, eq(users.id, roleAssignments.userId))
    .where(eq(roleAssignments.branchId, branchId))
    .orderBy(asc(users.firstName), asc(users.lastName));
  const officers = await db
    .selectDistinct({ userId: roleAssignments.userId })
    .from(roleAssignments)
    .innerJoin(users, eq(users.id, roleAssignments.userId))
    .where(
      and(
        eq(roleAssignments.branchId, branchId),
        or(eq(users.isOwner, true), and(inArray(roleAssignments.role, ["owner", "excom"]), inArray(roleAssignments.scopeType, ["branch", "chapter"]))),
      ),
    );
  const canChair = new Set(officers.map((r) => r.userId));
  return rows.map((r) => ({ ...r, canChair: canChair.has(r.id) }));
}
