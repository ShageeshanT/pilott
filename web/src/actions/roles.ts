"use server";

import { and, eq, inArray, ne, notInArray, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { branchUserIds } from "@/data/people";
import { addressMark, removalState } from "@/data/rejoin";
import { getDb } from "@/db/client";
import { chapters, events, eventVolunteers, roleAssignments, studentBranches, teams, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, idOf, optStr, SIGNED_OUT, str, strList, succeed, type ActionState } from "@/lib/action-state";
import { canManageBranch, canManageChapter, canManageEvent, canManageTeam } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { DONE_EVENT_STATUSES } from "@/lib/constants";
import { withChapters, withTeamChapters } from "@/lib/event-chapters";
import { eventIsClosed, setEventChair } from "@/lib/event-committee";
import { isUuid, safeId } from "@/lib/ids";
import { inBranch, keepPastPosition, personName } from "@/lib/membership";
import { branchExcomIds, notify } from "@/lib/notify";
import { claimPastVolunteering } from "@/lib/past-volunteering";
import { takeSharedLink } from "@/lib/shared-link";
import { parseSriLanka } from "@/lib/time";
import { chapterShort, fullName } from "@/lib/utils";

const CLOSED = "This event is closed, so its people are final. The SB ExCom can reopen it.";

function term(fd: FormData) {
  const start = str(fd, "termStart").slice(0, 10);
  const end = str(fd, "termEnd").slice(0, 10);
  if (start && !parseSriLanka(start)) return { error: fail("Check the term dates.", { termStart: "Not a real date" }) };
  if (end && !parseSriLanka(end)) return { error: fail("Check the term dates.", { termEnd: "Not a real date" }) };
  if (start && end && end < start) return { error: fail("The term ends before it starts.", { termEnd: "Before the start" }) };
  return { termStart: start || null, termEnd: end || null };
}

/** The position someone types or picks, kept to a sensible length. */
function position(fd: FormData, fallback: string) {
  return (optStr(fd, "positionTitle") ?? fallback).slice(0, 80);
}

/** The seat a person already holds in this scope, so a new title does not wipe out the old one. */
async function currentSeat(userId: string, scopeType: "branch" | "chapter", scopeId: string) {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(roleAssignments)
    .where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.scopeType, scopeType), eq(roleAssignments.scopeId, scopeId)))
    .limit(1);
  return row ?? null;
}

/** Student Branch ExCom: a seat on the branch committee with a position and term. Gives full branch access. */
export async function assignBranchOfficer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  const userId = idOf(fd, "userId");
  if (!canManageBranch(me, branchId)) return fail("Only the SB ExCom can appoint to the ExCom.");
  if (!userId) return fail("Pick a person.", { userId: "Required" });
  const positionTitle = position(fd, "Executive Committee Member");
  const dates = term(fd);
  if ("error" in dates) return dates.error!;
  const { termStart, termEnd } = dates;

  const db = await getDb();
  const [target] = await db.select({ isOwner: users.isOwner }).from(users).where(eq(users.id, userId)).limit(1);
  if (!target) return fail("That person no longer exists.");
  if (target.isOwner) return fail("The Student Branch account sits above the ExCom; it does not take a seat.");
  if (!(await inBranch(db, userId, branchId))) return fail("That person is not part of this branch yet.");
  const before = await currentSeat(userId, "branch", branchId);
  if (before && before.positionTitle !== positionTitle) await keepPastPosition(db, before);
  await db
    .insert(roleAssignments)
    .values({ userId, scopeType: "branch", scopeId: branchId, branchId, role: "excom", positionTitle, termStart, termEnd, assignedById: me.id })
    .onConflictDoUpdate({
      target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
      set: { role: "excom", positionTitle, termStart, termEnd, assignedById: me.id, updatedAt: new Date() },
    });
  const name = await personName(db, userId);
  await logActivity(db, { branchId, actorUserId: me.id, action: "role.sb_excom", entityType: "user", entityId: userId, summary: `${name} appointed SB ${positionTitle}` });
  await notify(db, [userId], { branchId, kind: "role", title: `You are now SB ${positionTitle}`, body: "You can approve events, verify hours and prepare letters.", path: "" }, me.id);
  revalidatePath("/", "layout");
  return succeed(`${name} is now SB ${positionTitle}.`);
}

/** Chapter ExCom: a seat on that chapter's committee. Gives access to the chapter, its teams and its events. */
export async function assignChapterOfficer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const chapterId = idOf(fd, "chapterId");
  const userId = idOf(fd, "userId");
  const db = await getDb();
  const [ch] = await db.select().from(chapters).where(eq(chapters.id, chapterId)).limit(1);
  if (!ch) return fail("Chapter not found.", { chapterId: "Pick a chapter" });
  if (!canManageChapter(me, ch.branchId, ch.id)) return fail("Only the SB ExCom or this chapter's ExCom can appoint here.");
  if (!userId) return fail("Pick a person.", { userId: "Required" });
  if (!(await inBranch(db, userId, ch.branchId))) return fail("That person is not part of this branch yet.");
  const positionTitle = position(fd, "Committee Member");
  const dates = term(fd);
  if ("error" in dates) return dates.error!;
  const { termStart, termEnd } = dates;
  const before = await currentSeat(userId, "chapter", ch.id);
  if (before && before.positionTitle !== positionTitle) await keepPastPosition(db, before);
  await db
    .insert(roleAssignments)
    .values({ userId, scopeType: "chapter", scopeId: ch.id, branchId: ch.branchId, role: "excom", positionTitle, termStart, termEnd, assignedById: me.id })
    .onConflictDoUpdate({
      target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
      set: { role: "excom", positionTitle, termStart, termEnd, assignedById: me.id, updatedAt: new Date() },
    });
  const name = await personName(db, userId);
  await logActivity(db, { branchId: ch.branchId, actorUserId: me.id, action: "role.chapter_excom", entityType: "user", entityId: userId, summary: `${name} appointed ${positionTitle} of ${ch.name}` });
  await notify(db, [userId], { branchId: ch.branchId, kind: "role", title: `You are now ${positionTitle} of ${chapterShort(ch.name)}`, path: `/chapters/${ch.slug}` }, me.id);
  revalidatePath("/", "layout");
  return succeed(`${name} is now ${positionTitle} of ${ch.name}.`);
}

/**
 * Event organizing committee: Chair, Vice Chair, Secretary, … The Chair is also mirrored onto
 * events.lead_user_id so lists can show who runs the event without another join.
 */
export async function assignEventOfficer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const eventId = idOf(fd, "eventId");
  const userId = idOf(fd, "userId");
  const db = await getDb();
  const [ev] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) return fail("Event not found.");
  if (!canManageEvent(me, await withChapters(db, ev))) return fail("Only the event committee or the ExCom above it can appoint here.");
  if (ev.closedAt) return fail(CLOSED);
  if (!userId) return fail("Pick a person.", { userId: "Required" });
  if (!(await inBranch(db, userId, ev.branchId))) return fail("That person is not part of this branch yet.");
  const positionTitle = position(fd, "Committee Member");
  // The event would go on showing them as its Chair, with nobody else in charge.
  if (userId === ev.leadUserId && positionTitle !== "Chair") return fail(`${await personName(db, userId)} is the Chair. Make someone else the Chair first.`, { positionTitle: "They are the Chair" });
  // There is one Chair: whoever has the seat now becomes Vice Chair, and everyone is told so.
  const before = positionTitle === "Chair" ? await db.select({ userId: roleAssignments.userId }).from(roleAssignments).where(and(eq(roleAssignments.scopeType, "event"), eq(roleAssignments.scopeId, ev.id), eq(roleAssignments.positionTitle, "Chair"), ne(roleAssignments.userId, userId))) : [];

  await db
    .insert(roleAssignments)
    .values({ userId, scopeType: "event", scopeId: ev.id, branchId: ev.branchId, role: "excom", positionTitle, assignedById: me.id })
    .onConflictDoUpdate({
      target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
      set: { role: "excom", positionTitle, assignedById: me.id, updatedAt: new Date() },
    });
  if (positionTitle === "Chair") await setEventChair(db, ev.id, userId, me.id);
  const name = await personName(db, userId);
  await logActivity(db, { branchId: ev.branchId, actorUserId: me.id, action: "role.event_excom", entityType: "event", entityId: ev.id, summary: `${name} appointed ${positionTitle} of "${ev.title}"` });
  await notify(db, [userId], { branchId: ev.branchId, kind: "role", title: `You are ${positionTitle} of "${ev.title}"`, path: `/events/${ev.id}` }, me.id);
  await notify(db, before.map((b) => b.userId), { branchId: ev.branchId, kind: "role", title: `You are now Vice Chair of "${ev.title}"`, body: `${name} is the Chair.`, path: `/events/${ev.id}` }, me.id);
  const moved = await Promise.all(before.map((b) => personName(db, b.userId)));
  revalidatePath("/", "layout");
  return succeed([`${name} is now ${positionTitle} of ${ev.title}.`, ...moved.map((n) => `${n} is now Vice Chair.`)].join(" "));
}

/** Removes one role row. SB ExCom members are downgraded to volunteer so they stay in the branch. */
export async function removeRole(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const id = idOf(fd, "assignmentId");
  const db = await getDb();
  const [ra] = await db.select().from(roleAssignments).where(eq(roleAssignments.id, id)).limit(1);
  if (!ra || !ra.branchId) return fail("Role not found.");

  if (ra.scopeType === "branch") {
    if (!canManageBranch(me, ra.branchId)) return fail("Not allowed.");
    if (ra.userId === me.id && !me.isOwner) return fail("You cannot remove your own ExCom seat.");
    if (ra.role === "owner") return fail("The Student Branch account cannot be removed.");
    if (ra.role !== "excom") return fail("They are not on the ExCom.");
    await keepPastPosition(db, ra);
    await db.update(roleAssignments).set({ role: "volunteer", positionTitle: null, termStart: null, termEnd: null, updatedAt: new Date() }).where(eq(roleAssignments.id, id));
  } else if (ra.scopeType === "chapter") {
    if (!canManageChapter(me, ra.branchId, ra.scopeId!)) return fail("Not allowed.");
    await keepPastPosition(db, ra);
    await db.delete(roleAssignments).where(eq(roleAssignments.id, id));
  } else if (ra.scopeType === "event") {
    const [ev] = await db.select().from(events).where(eq(events.id, ra.scopeId!)).limit(1);
    if (!ev || !canManageEvent(me, await withChapters(db, ev))) return fail("Not allowed.");
    if (ev.closedAt) return fail(CLOSED);
    await db.delete(roleAssignments).where(eq(roleAssignments.id, id));
    if (ev.leadUserId === ra.userId) {
      // The Chair left: hand the event to whoever else sits on the committee, or nobody.
      const [next] = await db
        .select({ userId: roleAssignments.userId })
        .from(roleAssignments)
        .where(and(eq(roleAssignments.scopeType, "event"), eq(roleAssignments.scopeId, ev.id)))
        .limit(1);
      if (next) await setEventChair(db, ev.id, next.userId, me.id);
      else await db.update(events).set({ leadUserId: null, updatedAt: new Date() }).where(eq(events.id, ev.id));
    }
  } else if (ra.scopeType === "team") {
    const [team] = await db.select().from(teams).where(eq(teams.id, ra.scopeId!)).limit(1);
    if (!team || !canManageTeam(me, await withTeamChapters(db, team))) return fail("Not allowed.");
    if (await eventIsClosed(db, team.eventId)) return fail(CLOSED);
    await keepPastPosition(db, ra);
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
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  const userId = idOf(fd, "userId");
  if (!canManageBranch(me, branchId)) return fail("Only the SB ExCom can remove people.");
  if (userId === me.id) return fail("You cannot remove yourself.");
  const db = await getDb();
  const [target] = await db.select({ isOwner: users.isOwner, email: users.email }).from(users).where(eq(users.id, safeId(userId))).limit(1);
  if (!target) return fail("That person is not part of this branch.");
  if (target.isOwner) return fail("The Student Branch account cannot be removed from its own branch.");
  const seats = userId ? await db.select().from(roleAssignments).where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.branchId, branchId))) : [];
  if (!seats.length) return fail("That person is not part of this branch.");
  const name = await personName(db, userId);
  // What they did on events that are over stays on their record, and in letters they already have. A
  // committee or team seat also counts as being in the branch, so it becomes a plain line on the event.
  const teamIds = seats.filter((s) => s.scopeType === "team" && s.scopeId).map((s) => s.scopeId!);
  const eventTeams = new Map((teamIds.length ? await db.select().from(teams).where(inArray(teams.id, teamIds)) : []).filter((t) => t.eventId).map((t) => [t.id, t]));
  const did = new Map<string, string>();
  // Written from the least senior up, so the last one in wins.
  const teamSeats = seats.filter((s) => s.scopeType === "team").sort((a, b) => Number(a.role === "lead") - Number(b.role === "lead"));
  for (const s of teamSeats) {
    const team = eventTeams.get(s.scopeId ?? "");
    if (team) did.set(team.eventId!, `${s.role === "lead" ? "Team lead" : "Team member"}, ${team.name}`);
  }
  for (const s of seats) if (s.scopeType === "event" && s.scopeId) did.set(s.scopeId, s.positionTitle ?? "Committee member");
  const over = and(eq(events.branchId, branchId), inArray(events.status, DONE_EVENT_STATUSES));
  const kept = did.size ? await db.select({ id: events.id }).from(events).where(and(over, inArray(events.id, [...did.keys()]))) : [];
  await db.transaction(async (tx) => {
    for (const seat of seats) await keepPastPosition(tx, seat);
    await tx.delete(roleAssignments).where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.branchId, branchId)));
    for (const { id: eventId } of kept) {
      const role = did.get(eventId)!;
      await tx
        .insert(eventVolunteers)
        .values({ branchId, eventId, userId, role, status: "registered", invitedById: me.id })
        .onConflictDoUpdate({ target: [eventVolunteers.eventId, eventVolunteers.userId], set: { role, status: "registered", updatedAt: new Date() } });
    }
    await tx
      .delete(eventVolunteers)
      .where(and(eq(eventVolunteers.userId, userId), eq(eventVolunteers.branchId, branchId), or(ne(eventVolunteers.status, "registered"), notInArray(eventVolunteers.eventId, tx.select({ id: events.id }).from(events).where(over)))));
    await tx.update(events).set({ leadUserId: null }).where(and(eq(events.branchId, branchId), eq(events.leadUserId, userId)));
  });
  await logActivity(db, { branchId, actorUserId: me.id, action: "member.removed", entityType: "user", entityId: userId, summary: `${name} was removed from the branch`, meta: addressMark(target.email) });
  revalidatePath("/", "layout");
  return succeed(`${name} removed from the branch.`);
}

/** SB ExCom: the answer to someone who was removed and asks to come back. */
export async function answerAskingBack(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  const userId = idOf(fd, "userId");
  if (!canManageBranch(me, branchId)) return fail("Only the SB ExCom can decide this.");
  const db = await getDb();
  const [person] = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.id, safeId(userId))).limit(1);
  if (!person || (await removalState(branchId, person)) !== "asked") return fail("Someone else on the ExCom has already answered.");
  const name = await personName(db, userId);
  const yes = str(fd, "answer") === "yes";
  if (yes) {
    await db.insert(roleAssignments).values({ userId, scopeType: "branch", scopeId: branchId, branchId, role: "volunteer", assignedById: me.id }).onConflictDoNothing();
    await notify(db, [userId], { branchId, kind: "role", title: "You are back in the branch", path: "" }, me.id);
    await claimPastVolunteering(db, userId);
  }
  await logActivity(db, { branchId, actorUserId: me.id, action: yes ? "member.let_back" : "member.removed", entityType: "user", entityId: userId, summary: yes ? `${name} was let back into the branch` : `${name} asked to come back and was not let in`, meta: addressMark(person.email) });
  revalidatePath("/", "layout");
  return succeed(yes ? `${name} is back in the branch.` : `${name} stays out. They can ask again.`);
}

/** Bulk add people to a team as lead or member. */
export async function addToTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const teamId = idOf(fd, "teamId");
  const role: "lead" | "member" = str(fd, "role") === "lead" ? "lead" : "member";
  const userIds = [...new Set(strList(fd, "userId").filter(isUuid))];
  if (!teamId) return fail("Pick a team.", { teamId: "Required" });
  if (!userIds.length) return fail("Select at least one person.");
  const db = await getDb();
  const [team] = await db.select().from(teams).where(eq(teams.id, teamId)).limit(1);
  if (!team) return fail("Team not found.");
  if (!canManageTeam(me, await withTeamChapters(db, team))) return fail("Not allowed.");
  if (await eventIsClosed(db, team.eventId)) return fail(CLOSED);

  // Only people already in the branch can join its teams.
  const allowed = new Set(await branchUserIds(team.branchId, userIds));
  const rows = userIds.filter((id) => allowed.has(id));
  if (!rows.length) return fail("None of the selected people are in this branch.");

  // Someone who leads the team stays its lead when they are ticked along with others as members.
  const added = await db
    .insert(roleAssignments)
    .values(rows.map((userId) => ({ userId, scopeType: "team" as const, scopeId: team.id, branchId: team.branchId, role, assignedById: me.id })))
    .onConflictDoUpdate({
      target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
      set: { role, assignedById: me.id, updatedAt: new Date() },
      setWhere: role === "lead" ? ne(roleAssignments.role, "lead") : sql`false`,
    })
    .returning({ userId: roleAssignments.userId });
  const already = rows.length - added.length;
  if (!added.length) return fail(`${already === 1 ? "They are" : "They are all"} already on ${team.name}.`);
  await logActivity(db, { branchId: team.branchId, actorUserId: me.id, action: "team.members_added", entityType: "team", entityId: team.id, summary: `${added.length} added to ${team.name} as ${role}` });
  await notify(db, added.map((r) => r.userId), { branchId: team.branchId, kind: "role", title: role === "lead" ? `You lead the ${team.name} team` : `You're on the ${team.name} team`, path: `/teams/${team.id}` }, me.id);
  revalidatePath("/", "layout");
  return succeed(`${added.length} added to ${team.name}.${already ? ` ${already} already on it.` : ""}`);
}

export async function setTeamRole(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const id = idOf(fd, "assignmentId");
  const role = str(fd, "role") === "lead" ? "lead" : "member";
  const db = await getDb();
  const [ra] = await db.select().from(roleAssignments).where(eq(roleAssignments.id, id)).limit(1);
  if (!ra || ra.scopeType !== "team" || !ra.scopeId) return fail("Not found.");
  const [team] = await db.select().from(teams).where(eq(teams.id, ra.scopeId)).limit(1);
  if (!team || !canManageTeam(me, await withTeamChapters(db, team))) return fail("Not allowed.");
  if (await eventIsClosed(db, team.eventId)) return fail(CLOSED);
  if (ra.role === "lead" && role !== "lead") await keepPastPosition(db, ra);
  if (ra.role !== "lead" && role === "lead") await notify(db, [ra.userId], { branchId: team.branchId, kind: "role", title: `You lead the ${team.name} team`, path: `/teams/${team.id}` }, me.id);
  await db.update(roleAssignments).set({ role, updatedAt: new Date() }).where(eq(roleAssignments.id, id));
  revalidatePath("/", "layout");
  return succeed(role === "lead" ? "Promoted to team lead." : "Changed to team member.");
}

/** Self-service: join a branch as a volunteer. */
export async function joinBranch(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  const db = await getDb();
  const [branch] = await db.select().from(studentBranches).where(eq(studentBranches.id, branchId)).limit(1);
  if (!branch) return fail("Branch not found.", { branchId: "Pick a branch" });
  if (!(await inBranch(db, me.id, branch.id))) {
    // Someone an officer took out does not walk back in alone: the SB ExCom decides.
    const removed = await removalState(branch.id, me);
    if (removed === "asked") return fail("You have already asked. The SB ExCom has to let you back in.");
    if (removed === "removed") {
      const name = fullName(me);
      await logActivity(db, { branchId: branch.id, actorUserId: me.id, action: "member.asked_back", entityType: "user", entityId: me.id, summary: `${name} asked to come back to the branch`, meta: addressMark(me.email) });
      await notify(db, await branchExcomIds(db, branch.id), { branchId: branch.id, kind: "role", title: `${name} wants to come back`, body: "They were removed from the branch before. Let them in or not on the People page.", path: "/members" }, me.id);
      revalidatePath("/", "layout");
      return succeed("An officer removed you from this branch before, so the SB ExCom has to let you back in. We have asked them.");
    }
  }
  const [joined] = await db
    .insert(roleAssignments)
    .values({ userId: me.id, scopeType: "branch", scopeId: branch.id, branchId: branch.id, role: "volunteer" })
    .onConflictDoNothing()
    .returning({ id: roleAssignments.id });
  if (joined) await logActivity(db, { branchId: branch.id, actorUserId: me.id, action: "user.joined", entityType: "user", entityId: me.id, summary: `${fullName(me)} joined the branch` });
  await claimPastVolunteering(db, me.id);
  revalidatePath("/", "layout");
  return succeed(`Welcome to ${branch.name}.`, { path: (await takeSharedLink(`/b/${branch.slug}`)) ?? `/b/${branch.slug}` });
}
