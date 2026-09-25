"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { chapters, roleAssignments, studentBranches, teams, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, optStr, str, strList, succeed, type ActionState } from "@/lib/action-state";
import { canManageBranch, canManageChapter, canManageTeam } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { fullName } from "@/lib/utils";

const dateOpt = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal(""));

async function userName(userId: string) {
  const db = await getDb();
  const [u] = await db.select({ firstName: users.firstName, lastName: users.lastName }).from(users).where(eq(users.id, userId)).limit(1);
  return u ? fullName(u) : "Someone";
}

/** Branch ExCom: makes the user a branch admin with a position title and term. */
export async function assignBranchOfficer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const branchId = str(fd, "branchId");
  const userId = str(fd, "userId");
  if (!canManageBranch(me, branchId)) return fail("Only branch admins can assign officers.");
  if (!userId) return fail("Pick a person.", { userId: "Required" });
  const positionTitle = optStr(fd, "positionTitle");
  const termStart = dateOpt.parse(str(fd, "termStart")) || null;
  const termEnd = dateOpt.parse(str(fd, "termEnd")) || null;

  const db = await getDb();
  await db
    .insert(roleAssignments)
    .values({ userId, scopeType: "branch", scopeId: branchId, branchId, role: "admin", positionTitle, termStart, termEnd, assignedById: me.id })
    .onConflictDoUpdate({
      target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
      set: { role: "admin", positionTitle, termStart, termEnd, assignedById: me.id, updatedAt: new Date() },
    });
  const name = await userName(userId);
  await logActivity(db, { branchId, actorUserId: me.id, action: "role.officer", entityType: "user", entityId: userId, summary: `${name} appointed ${positionTitle ?? "branch admin"}` });
  revalidatePath("/", "layout");
  return succeed(`${name} is now ${positionTitle ?? "a branch admin"}.`);
}

/** Chapter officers get manager access to that chapter. */
export async function assignChapterOfficer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const chapterId = str(fd, "chapterId");
  const userId = str(fd, "userId");
  const db = await getDb();
  const [ch] = await db.select().from(chapters).where(eq(chapters.id, chapterId)).limit(1);
  if (!ch) return fail("Chapter not found.");
  if (!canManageChapter(me, ch.branchId, ch.id)) return fail("Not allowed.");
  if (!userId) return fail("Pick a person.", { userId: "Required" });
  const [membership] = await db
    .select({ id: roleAssignments.id })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.branchId, ch.branchId)))
    .limit(1);
  if (!membership) return fail("That person is not part of this branch yet.");
  const positionTitle = optStr(fd, "positionTitle");
  await db
    .insert(roleAssignments)
    .values({ userId, scopeType: "chapter", scopeId: ch.id, branchId: ch.branchId, role: "manager", positionTitle, assignedById: me.id })
    .onConflictDoUpdate({
      target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
      set: { role: "manager", positionTitle, assignedById: me.id, updatedAt: new Date() },
    });
  const name = await userName(userId);
  await logActivity(db, { branchId: ch.branchId, actorUserId: me.id, action: "role.chapter", entityType: "user", entityId: userId, summary: `${name} appointed ${positionTitle ?? "officer"} of ${ch.name}` });
  revalidatePath("/", "layout");
  return succeed(`${name} added to ${ch.name}.`);
}

/** Removes one role row. Branch admins are downgraded to volunteer instead of removed. */
export async function removeRole(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const id = str(fd, "assignmentId");
  const db = await getDb();
  const [ra] = await db.select().from(roleAssignments).where(eq(roleAssignments.id, id)).limit(1);
  if (!ra || !ra.branchId) return fail("Role not found.");

  if (ra.scopeType === "branch") {
    if (!canManageBranch(me, ra.branchId)) return fail("Not allowed.");
    if (ra.userId === me.id && !me.isOwner) return fail("You cannot remove your own admin access.");
    await db.update(roleAssignments).set({ role: "volunteer", positionTitle: null, termStart: null, termEnd: null, updatedAt: new Date() }).where(eq(roleAssignments.id, id));
  } else if (ra.scopeType === "chapter") {
    if (!canManageChapter(me, ra.branchId, ra.scopeId!)) return fail("Not allowed.");
    await db.delete(roleAssignments).where(eq(roleAssignments.id, id));
  } else if (ra.scopeType === "team") {
    const [team] = await db.select().from(teams).where(eq(teams.id, ra.scopeId!)).limit(1);
    if (!team || !canManageTeam(me, team)) return fail("Not allowed.");
    await db.delete(roleAssignments).where(eq(roleAssignments.id, id));
  } else {
    return fail("Not allowed.");
  }
  revalidatePath("/", "layout");
  return succeed("Role removed.");
}

/** Kick someone out of the branch entirely (all branch, chapter and team roles). */
export async function removeFromBranch(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const branchId = str(fd, "branchId");
  const userId = str(fd, "userId");
  if (!canManageBranch(me, branchId)) return fail("Only branch admins can remove people.");
  if (userId === me.id) return fail("You cannot remove yourself.");
  const db = await getDb();
  const name = await userName(userId);
  await db.delete(roleAssignments).where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.branchId, branchId)));
  await logActivity(db, { branchId, actorUserId: me.id, action: "member.removed", entityType: "user", entityId: userId, summary: `${name} was removed from the branch` });
  revalidatePath("/", "layout");
  return succeed(`${name} removed from the branch.`);
}

/** Bulk add people to a team as lead or member. */
export async function addToTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const teamId = str(fd, "teamId");
  const role = str(fd, "role") === "lead" ? "lead" : "member";
  const userIds = [...new Set(strList(fd, "userId"))];
  if (!teamId) return fail("Pick a team.", { teamId: "Required" });
  if (!userIds.length) return fail("Select at least one person.");
  const db = await getDb();
  const [team] = await db.select().from(teams).where(eq(teams.id, teamId)).limit(1);
  if (!team) return fail("Team not found.");
  if (!canManageTeam(me, team)) return fail("Not allowed.");

  // Only people already in the branch can join its teams.
  const inBranch = await db
    .selectDistinct({ userId: roleAssignments.userId })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.branchId, team.branchId), inArray(roleAssignments.userId, userIds)));
  const allowed = new Set(inBranch.map((r) => r.userId));
  const rows = userIds.filter((id) => allowed.has(id));
  if (!rows.length) return fail("None of the selected people are in this branch.");

  for (const userId of rows) {
    await db
      .insert(roleAssignments)
      .values({ userId, scopeType: "team", scopeId: team.id, branchId: team.branchId, role, assignedById: me.id })
      .onConflictDoUpdate({
        target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
        set: { role, assignedById: me.id, updatedAt: new Date() },
      });
  }
  await logActivity(db, { branchId: team.branchId, actorUserId: me.id, action: "team.members_added", entityType: "team", entityId: team.id, summary: `${rows.length} added to ${team.name} as ${role}` });
  revalidatePath("/", "layout");
  return succeed(`${rows.length} added to ${team.name}.`);
}

export async function setTeamRole(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const id = str(fd, "assignmentId");
  const role = str(fd, "role") === "lead" ? "lead" : "member";
  const db = await getDb();
  const [ra] = await db.select().from(roleAssignments).where(eq(roleAssignments.id, id)).limit(1);
  if (!ra || ra.scopeType !== "team" || !ra.scopeId) return fail("Not found.");
  const [team] = await db.select().from(teams).where(eq(teams.id, ra.scopeId)).limit(1);
  if (!team || !canManageTeam(me, team)) return fail("Not allowed.");
  await db.update(roleAssignments).set({ role, updatedAt: new Date() }).where(eq(roleAssignments.id, id));
  revalidatePath("/", "layout");
  return succeed(role === "lead" ? "Promoted to team lead." : "Changed to team member.");
}

/** Self-service: join a branch as a volunteer. */
export async function joinBranch(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const branchId = str(fd, "branchId");
  const db = await getDb();
  const [branch] = await db.select().from(studentBranches).where(eq(studentBranches.id, branchId)).limit(1);
  if (!branch) return fail("Branch not found.", { branchId: "Pick a branch" });
  await db
    .insert(roleAssignments)
    .values({ userId: me.id, scopeType: "branch", scopeId: branch.id, branchId: branch.id, role: "volunteer" })
    .onConflictDoNothing();
  await logActivity(db, { branchId: branch.id, actorUserId: me.id, action: "user.joined", entityType: "user", entityId: me.id, summary: `${fullName(me)} joined the branch` });
  revalidatePath("/", "layout");
  return succeed(`Welcome to ${branch.name}.`, { slug: branch.slug });
}
