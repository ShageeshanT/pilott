"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { chapters, events, eventVolunteers, roleAssignments, studentBranches, teams, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, optStr, str, strList, succeed, type ActionState } from "@/lib/action-state";
import { canAppointEventChair, canManageBranch, canManageChapter, canManageEvent, canManageTeam } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { withChapters, withTeamChapters } from "@/lib/event-chapters";
import { setEventChair, userMayChairEvent } from "@/lib/event-committee";
import { fullName } from "@/lib/utils";

const dateOpt = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal(""));

async function userName(userId: string) {
  const db = await getDb();
  const [u] = await db.select({ firstName: users.firstName, lastName: users.lastName }).from(users).where(eq(users.id, userId)).limit(1);
  return u ? fullName(u) : "Someone";
}

async function inBranch(userId: string, branchId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ id: roleAssignments.id })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.branchId, branchId)))
    .limit(1);
  return !!row;
}

function term(fd: FormData) {
  return { termStart: dateOpt.parse(str(fd, "termStart")) || null, termEnd: dateOpt.parse(str(fd, "termEnd")) || null };
}

/** Student Branch ExCom: a seat on the branch committee with a position and term. Gives full branch access. */
export async function assignBranchOfficer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const branchId = str(fd, "branchId");
  const userId = str(fd, "userId");
  if (!canManageBranch(me, branchId)) return fail("Only the SB ExCom can appoint to the ExCom.");
  if (!userId) return fail("Pick a person.", { userId: "Required" });
  const positionTitle = optStr(fd, "positionTitle") ?? "Executive Committee Member";
  const { termStart, termEnd } = term(fd);

  const db = await getDb();
  const [target] = await db.select({ isOwner: users.isOwner }).from(users).where(eq(users.id, userId)).limit(1);
  if (!target) return fail("That person no longer exists.");
  if (target.isOwner) return fail("The Student Branch account sits above the ExCom; it does not take a seat.");
  await db
    .insert(roleAssignments)
    .values({ userId, scopeType: "branch", scopeId: branchId, branchId, role: "excom", positionTitle, termStart, termEnd, assignedById: me.id })
    .onConflictDoUpdate({
      target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
      set: { role: "excom", positionTitle, termStart, termEnd, assignedById: me.id, updatedAt: new Date() },
    });
  const name = await userName(userId);
  await logActivity(db, { branchId, actorUserId: me.id, action: "role.sb_excom", entityType: "user", entityId: userId, summary: `${name} appointed SB ${positionTitle}` });
  revalidatePath("/", "layout");
  return succeed(`${name} is now SB ${positionTitle}.`);
}

/** Chapter ExCom: a seat on that chapter's committee. Gives access to the chapter, its teams and its events. */
export async function assignChapterOfficer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const chapterId = str(fd, "chapterId");
  const userId = str(fd, "userId");
  const db = await getDb();
  const [ch] = await db.select().from(chapters).where(eq(chapters.id, chapterId)).limit(1);
  if (!ch) return fail("Chapter not found.", { chapterId: "Pick a chapter" });
  if (!canManageChapter(me, ch.branchId, ch.id)) return fail("Only the SB ExCom or this chapter's ExCom can appoint here.");
  if (!userId) return fail("Pick a person.", { userId: "Required" });
  if (!(await inBranch(userId, ch.branchId))) return fail("That person is not part of this branch yet.");
  const positionTitle = optStr(fd, "positionTitle") ?? "Committee Member";
  const { termStart, termEnd } = term(fd);
  await db
    .insert(roleAssignments)
    .values({ userId, scopeType: "chapter", scopeId: ch.id, branchId: ch.branchId, role: "excom", positionTitle, termStart, termEnd, assignedById: me.id })
    .onConflictDoUpdate({
      target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
      set: { role: "excom", positionTitle, termStart, termEnd, assignedById: me.id, updatedAt: new Date() },
    });
  const name = await userName(userId);
  await logActivity(db, { branchId: ch.branchId, actorUserId: me.id, action: "role.chapter_excom", entityType: "user", entityId: userId, summary: `${name} appointed ${positionTitle} of ${ch.name}` });
  revalidatePath("/", "layout");
  return succeed(`${name} is now ${positionTitle} of ${ch.name}.`);
}

/**
 * Event organizing committee: Chair, Vice Chair, Secretary, … The Chair is also mirrored onto
 * events.lead_user_id so lists can show who runs the event without another join.
 */
export async function assignEventOfficer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const eventId = str(fd, "eventId");
  const userId = str(fd, "userId");
  const db = await getDb();
  const [ev] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) return fail("Event not found.");
  const scoped = await withChapters(db, ev);
  if (!canManageEvent(me, scoped)) return fail("Only the event committee or the ExCom above it can appoint here.");
  if (!userId) return fail("Pick a person.", { userId: "Required" });
  if (!(await inBranch(userId, ev.branchId))) return fail("That person is not part of this branch yet.");
  const positionTitle = optStr(fd, "positionTitle") ?? "Committee Member";
  if (positionTitle === "Chair") {
    if (!canAppointEventChair(me, scoped)) return fail("Only the Student Branch account or ExCom can appoint the Chair.");
    if (!(await userMayChairEvent(db, userId, ev.branchId))) {
      return fail("Only someone on the SB or chapter ExCom can be event Chair. Volunteers stay on teams or as committee members.");
    }
  }

  await db
    .insert(roleAssignments)
    .values({ userId, scopeType: "event", scopeId: ev.id, branchId: ev.branchId, role: "excom", positionTitle, assignedById: me.id })
    .onConflictDoUpdate({
      target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
      set: { role: "excom", positionTitle, assignedById: me.id, updatedAt: new Date() },
    });
  if (positionTitle === "Chair") await setEventChair(db, ev.id, userId, me.id);
  const name = await userName(userId);
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "role.event_excom", entityType: "event", entityId: ev.id, summary: `${name} appointed ${positionTitle} of "${ev.title}"` });
  revalidatePath("/", "layout");
  return succeed(`${name} is now ${positionTitle} of ${ev.title}.`);
}

/** Removes one role row. SB ExCom members are downgraded to volunteer so they stay in the branch. */
export async function removeRole(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const id = str(fd, "assignmentId");
  const db = await getDb();
  const [ra] = await db.select().from(roleAssignments).where(eq(roleAssignments.id, id)).limit(1);
  if (!ra || !ra.branchId) return fail("Role not found.");

  if (ra.scopeType === "branch") {
    if (!canManageBranch(me, ra.branchId)) return fail("Not allowed.");
    if (ra.userId === me.id && !me.isOwner) return fail("You cannot remove your own ExCom seat.");
    if (ra.role === "owner") return fail("The Student Branch account cannot be removed.");
    await db.update(roleAssignments).set({ role: "volunteer", positionTitle: null, termStart: null, termEnd: null, updatedAt: new Date() }).where(eq(roleAssignments.id, id));
  } else if (ra.scopeType === "chapter") {
    if (!canManageChapter(me, ra.branchId, ra.scopeId!)) return fail("Not allowed.");
    await db.delete(roleAssignments).where(eq(roleAssignments.id, id));
  } else if (ra.scopeType === "event") {
    const [ev] = await db.select().from(events).where(eq(events.id, ra.scopeId!)).limit(1);
    if (!ev) return fail("Not allowed.");
    const scoped = await withChapters(db, ev);
    if (!canManageEvent(me, scoped)) return fail("Not allowed.");
    if (ra.positionTitle === "Chair" && !canAppointEventChair(me, scoped)) {
      return fail("Only the Student Branch account or ExCom can remove the Chair.");
    }
    await db.delete(roleAssignments).where(eq(roleAssignments.id, id));
    if (ev.leadUserId === ra.userId) {
      // Chair is named by the Student Branch account or ExCom, not by whoever is next on the committee.
      await db.update(events).set({ leadUserId: null, updatedAt: new Date() }).where(eq(events.id, ev.id));
    }
  } else if (ra.scopeType === "team") {
    const [team] = await db.select().from(teams).where(eq(teams.id, ra.scopeId!)).limit(1);
    if (!team || !canManageTeam(me, await withTeamChapters(db, team))) return fail("Not allowed.");
    await db.delete(roleAssignments).where(eq(roleAssignments.id, id));
  } else {
    return fail("Not allowed.");
  }
  revalidatePath("/", "layout");
  return succeed("Role removed.");
}

/** Kick someone out of the branch entirely (all branch, chapter, event and team roles). */
export async function removeFromBranch(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const branchId = str(fd, "branchId");
  const userId = str(fd, "userId");
  if (!canManageBranch(me, branchId)) return fail("Only the SB ExCom can remove people.");
  if (userId === me.id) return fail("You cannot remove yourself.");
  const db = await getDb();
  const [target] = await db.select({ isOwner: users.isOwner }).from(users).where(eq(users.id, userId)).limit(1);
  if (target?.isOwner) return fail("The Student Branch account cannot be removed from its own branch.");
  const name = await userName(userId);
  await db.delete(roleAssignments).where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.branchId, branchId)));
  await db.delete(eventVolunteers).where(and(eq(eventVolunteers.userId, userId), eq(eventVolunteers.branchId, branchId)));
  await db.update(events).set({ leadUserId: null }).where(and(eq(events.branchId, branchId), eq(events.leadUserId, userId)));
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
  if (!canManageTeam(me, await withTeamChapters(db, team))) return fail("Not allowed.");

  // Only people already in the branch can join its teams.
  const inBranchRows = await db
    .selectDistinct({ userId: roleAssignments.userId })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.branchId, team.branchId), inArray(roleAssignments.userId, userIds)));
  const allowed = new Set(inBranchRows.map((r) => r.userId));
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
  if (!team || !canManageTeam(me, await withTeamChapters(db, team))) return fail("Not allowed.");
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
