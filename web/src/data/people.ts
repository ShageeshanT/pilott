import { and, asc, count, countDistinct, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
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
import { isUuid } from "@/lib/ids";
import { realPerson } from "@/lib/membership";
import { rankOf } from "@/lib/permissions";

/** What any member of a branch may see of another. The email is not part of it: these rows reach the browser. */
export type PublicUser = Pick<User, "id" | "firstName" | "lastName" | "handle" | "avatarUrl" | "headline" | "verifiedAt" | "memberStatus">;

export const publicUserColumns = {
  id: users.id,
  firstName: users.firstName,
  lastName: users.lastName,
  handle: users.handle,
  avatarUrl: users.avatarUrl,
  headline: users.headline,
  verifiedAt: users.verifiedAt,
  memberStatus: users.memberStatus,
};

/** With the email, for the ExCom's own pages and for text made on the server. */
export const userColumnsWithEmail = { ...publicUserColumns, email: users.email };

export type NamedRole = RoleAssignment & { scopeName: string | null; scopeSlug: string | null };

export type PersonRow = {
  user: PublicUser & Pick<User, "email" | "university" | "degreeProgram" | "graduationYear" | "ieeeMemberNumber" | "createdAt">;
  /** Their IEEE societies on the roster, when their account is linked to it. */
  societies: string | null;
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
        ...userColumnsWithEmail,
        university: users.university,
        degreeProgram: users.degreeProgram,
        graduationYear: users.graduationYear,
        ieeeMemberNumber: users.ieeeMemberNumber,
        createdAt: users.createdAt,
      },
      role: roleAssignments,
      societies: ieeeMembers.societies,
    })
    .from(roleAssignments)
    .innerJoin(users, eq(users.id, roleAssignments.userId))
    .leftJoin(ieeeMembers, eq(ieeeMembers.id, users.ieeeMemberId))
    .where(and(eq(roleAssignments.branchId, branchId), realPerson))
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
      entry = { user: r.user, societies: r.societies, roles: [], headline: roleKey(r.role) };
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

/** How many people hold any role in the branch. */
export async function countBranchPeople(branchId: string) {
  const db = await getDb();
  const [row] = await db.select({ n: countDistinct(roleAssignments.userId) }).from(roleAssignments).innerJoin(users, eq(users.id, roleAssignments.userId)).where(and(eq(roleAssignments.branchId, branchId), realPerson));
  return row?.n ?? 0;
}

/** The ids of everyone in the branch, or of those among `only` who are in it. */
export async function branchUserIds(branchId: string, only?: string[]) {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ userId: roleAssignments.userId })
    .from(roleAssignments)
    .innerJoin(users, eq(users.id, roleAssignments.userId))
    .where(and(eq(roleAssignments.branchId, branchId), realPerson, only ? inArray(roleAssignments.userId, only) : undefined));
  return rows.map((r) => r.userId);
}

/** What the roster table shows. The rest of a row (the raw import, contact details) stays in the database. */
const rosterColumns = {
  id: ieeeMembers.id,
  memberNumber: ieeeMembers.memberNumber,
  firstName: ieeeMembers.firstName,
  lastName: ieeeMembers.lastName,
  email: ieeeMembers.email,
  program: ieeeMembers.program,
  grade: ieeeMembers.grade,
  status: ieeeMembers.status,
  societies: ieeeMembers.societies,
  lastSeenAt: ieeeMembers.lastSeenAt,
};
export type RosterRow = { member: Pick<IeeeMember, keyof typeof rosterColumns>; account: { id: string; handle: string | null } | null };
const ROSTER_PAGE = 50;

export async function listBranchRoster(
  branchId: string,
  filter: { status?: "active" | "arrears" | "inactive" | "unknown" | null; q?: string | null; page?: number } = {},
) {
  const db = await getDb();
  const conds = [eq(ieeeMembers.branchId, branchId)];
  if (filter.status) conds.push(eq(ieeeMembers.status, filter.status));
  if (filter.q) {
    // Someone searching for "50%" or "a_b" means those characters, not "anything".
    const q = `%${filter.q.replace(/[\\%_]/g, "\\$&")}%`;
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
  const readPage = (page: number): Promise<RosterRow[]> =>
    db
      .select({ member: rosterColumns, account: { id: users.id, handle: users.handle } })
      .from(ieeeMembers)
      .leftJoin(users, eq(users.ieeeMemberId, ieeeMembers.id))
      .where(where)
      .orderBy(asc(ieeeMembers.lastName), asc(ieeeMembers.firstName), asc(ieeeMembers.id))
      .limit(ROSTER_PAGE)
      .offset(page * ROSTER_PAGE);
  const wanted = Math.min(Math.max(0, Math.trunc(filter.page ?? 0)), 100_000);
  const [first, [{ total }]] = await Promise.all([readPage(wanted), db.select({ total: count() }).from(ieeeMembers).where(where)]);
  const pages = Math.max(1, Math.ceil(total / ROSTER_PAGE));
  const page = Math.min(wanted, pages - 1);
  // A page number past the end (an old link, or a shorter roster since) shows the last page.
  const rows = page === wanted ? first : await readPage(page);
  return { rows, total, page, pages };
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
  const [row] = await db
    .select()
    .from(users)
    .where(isUuid(key) ? eq(users.id, key) : eq(users.handle, key.toLowerCase()))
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

/**
 * Everyone in the branch, for the lists people are picked from. Two people with the same name are told
 * apart by @handle, never by email: every volunteer's browser gets this list with the task board.
 */
export async function branchPeopleOptions(branchId: string) {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ id: users.id, firstName: users.firstName, lastName: users.lastName, handle: users.handle, avatarUrl: users.avatarUrl })
    .from(roleAssignments)
    .innerJoin(users, eq(users.id, roleAssignments.userId))
    .where(and(eq(roleAssignments.branchId, branchId), realPerson))
    .orderBy(asc(users.firstName), asc(users.lastName));
  return rows;
}
