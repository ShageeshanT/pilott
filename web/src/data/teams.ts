import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { chapters, events, roleAssignments, tasks, teams, users, type Role, type Team } from "@/db/schema";
import { eventChapterIds } from "@/lib/event-chapters";
import { isUuid } from "@/lib/ids";
import { publicUserColumns, type PublicUser } from "./people";

export type TeamMember = { user: PublicUser; role: Role; assignmentId: string };

export type TeamListRow = {
  team: Team;
  eventTitle: string | null;
  chapterName: string | null;
  chapterSlug: string | null;
  members: TeamMember[];
  openTasks: number;
};

export async function listTeams(branchId: string): Promise<TeamListRow[]> {
  const db = await getDb();
  const rows = await db
    .select({
      team: teams,
      eventTitle: events.title,
      chapterName: chapters.name,
      chapterSlug: chapters.slug,
      openTasks: sql<number>`(select count(*)::int from ${tasks} where ${tasks.teamId} = ${teams.id} and ${tasks.status} <> 'done')`,
    })
    .from(teams)
    .leftJoin(events, eq(events.id, teams.eventId))
    .leftJoin(chapters, eq(chapters.id, teams.chapterId))
    .where(eq(teams.branchId, branchId))
    .orderBy(asc(teams.kind), asc(teams.name));

  const ids = rows.map((r) => r.team.id);
  const members = ids.length
    ? await db
        .select({ teamId: roleAssignments.scopeId, role: roleAssignments.role, assignmentId: roleAssignments.id, user: publicUserColumns })
        .from(roleAssignments)
        .innerJoin(users, eq(users.id, roleAssignments.userId))
        .where(and(eq(roleAssignments.scopeType, "team"), inArray(roleAssignments.scopeId, ids)))
        .orderBy(desc(roleAssignments.role), asc(users.firstName))
    : [];
  const byTeam = new Map<string, TeamMember[]>();
  for (const m of members) {
    if (!m.teamId) continue;
    const list = byTeam.get(m.teamId) ?? [];
    list.push({ user: m.user, role: m.role, assignmentId: m.assignmentId });
    byTeam.set(m.teamId, list);
  }
  return rows.map((r) => ({
    ...r,
    members: (byTeam.get(r.team.id) ?? []).sort((a, b) => (a.role === "lead" ? -1 : b.role === "lead" ? 1 : 0)),
  }));
}

export async function getTeam(branchId: string, teamId: string) {
  if (!isUuid(teamId)) return null;
  const db = await getDb();
  const [row] = await db
    .select({ team: teams, eventTitle: events.title, eventId: events.id, chapterName: chapters.name, chapterSlug: chapters.slug })
    .from(teams)
    .leftJoin(events, eq(events.id, teams.eventId))
    .leftJoin(chapters, eq(chapters.id, teams.chapterId))
    .where(and(eq(teams.id, teamId), eq(teams.branchId, branchId)))
    .limit(1);
  if (!row) return null;
  const members = await db
    .select({ role: roleAssignments.role, assignmentId: roleAssignments.id, user: publicUserColumns, createdAt: roleAssignments.createdAt })
    .from(roleAssignments)
    .innerJoin(users, eq(users.id, roleAssignments.userId))
    .where(and(eq(roleAssignments.scopeType, "team"), eq(roleAssignments.scopeId, teamId)))
    .orderBy(asc(users.firstName));
  // A team under an event answers to every chapter organising that event (a collab has several).
  const chapterIds = row.team.eventId ? await eventChapterIds(db, row.team.eventId) : row.team.chapterId ? [row.team.chapterId] : [];
  return {
    ...row,
    chapterIds,
    members: members.sort((a, b) => (a.role === "lead" ? -1 : b.role === "lead" ? 1 : 0)),
  };
}

export async function teamOptions(branchId: string) {
  const db = await getDb();
  return db
    .select({ id: teams.id, name: teams.name, kind: teams.kind, color: teams.color })
    .from(teams)
    .where(eq(teams.branchId, branchId))
    .orderBy(asc(teams.kind), asc(teams.name));
}
