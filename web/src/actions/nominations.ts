"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { awardNominations, awards, studentBranches, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, idOf, SIGNED_OUT, str, succeed, type ActionState } from "@/lib/action-state";
import { logActivity } from "@/lib/activity";
import { lockAwards, setAside, settleNominations, yearWinner } from "@/lib/award-rules";
import { AWARD_CATEGORIES } from "@/lib/constants";
import { NO_ID } from "@/lib/ids";
import { inBranch, personName } from "@/lib/membership";
import { branchExcomIds, notify } from "@/lib/notify";
import { needsEnglish } from "@/lib/pdf-text";
import { canManageBranch, isInBranch } from "@/lib/permissions";
import { branchYear, currentYear } from "@/lib/year";

/** Anyone in the branch puts a name forward for one of this year's awards. One nomination per person per name. */
export async function nominate(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const db = await getDb();
  const [branch] = await db
    .select()
    .from(studentBranches)
    .where(eq(studentBranches.id, idOf(fd, "branchId") || NO_ID))
    .limit(1);
  if (!branch) return fail("Branch not found.");
  if (!isInBranch(me, branch.id)) return fail("Join the branch first.");
  const category = AWARD_CATEGORIES.find((c) => c.key === str(fd, "category"));
  if (!category) return fail("Pick an award.", { category: "Required" });
  const nomineeId = idOf(fd, "userId");
  if (!nomineeId) return fail("Pick a person.", { userId: "Required" });
  if (nomineeId === me.id) return fail("You can't nominate yourself. Ask someone who worked with you.", { userId: "Pick someone else" });
  const [nominee] = await db.select({ isOwner: users.isOwner }).from(users).where(eq(users.id, nomineeId)).limit(1);
  if (!nominee || nominee.isOwner || !(await inBranch(db, nomineeId, branch.id))) return fail("That person is not part of this branch.", { userId: "Pick again" });
  const reason = str(fd, "reason");
  if (reason.length < 20) return fail("Say why they deserve it.", { reason: "A sentence or two, please" });
  if (reason.length > 800) return fail("That is too long.", { reason: "Up to 800 characters" });

  const year = currentYear(branch.yearStartMonth);
  const winner = await yearWinner(db, branch.id, category.title, year.start);
  if (winner) return fail(`${category.title} for ${year.label} already went to ${winner}.`);
  const [row] = await db
    .insert(awardNominations)
    .values({ branchId: branch.id, category: category.key, year: year.start, nomineeId, nominatedById: me.id, reason })
    .onConflictDoNothing()
    .returning({ id: awardNominations.id });
  const name = await personName(db, nomineeId);
  if (!row) return fail(`You already nominated ${name} for this award.`);
  await notify(db, await branchExcomIds(db, branch.id), { branchId: branch.id, kind: "award", title: `${name} was nominated for ${category.title}`, path: "/awards?tab=nominations" }, me.id);
  revalidatePath("/", "layout");
  return succeed(`Thanks. ${name}'s nomination is with the SB ExCom.`);
}

/** The person who made a nomination takes it back while it is still open. */
export async function withdrawNomination(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const db = await getDb();
  const gone = await db
    .delete(awardNominations)
    .where(and(eq(awardNominations.id, idOf(fd, "nominationId") || NO_ID), eq(awardNominations.nominatedById, me.id), eq(awardNominations.status, "open")))
    .returning({ id: awardNominations.id });
  if (!gone.length) return fail("That nomination can no longer be withdrawn.");
  revalidatePath("/", "layout");
  return succeed("Nomination withdrawn.");
}

/**
 * The SB ExCom's decision on one person for one award. Choosing them gives the award and settles
 * every open name in that category; declining sets aside everyone's nomination of this person.
 */
export async function decideNomination(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const db = await getDb();
  const [nomination] = await db
    .select()
    .from(awardNominations)
    .where(eq(awardNominations.id, idOf(fd, "nominationId") || NO_ID))
    .limit(1);
  if (!nomination) return fail("This nomination is gone. The person who made it may have withdrawn it.");
  if (!canManageBranch(me, nomination.branchId)) return fail("Only the SB ExCom decides on awards.");
  const DECIDED = "This nomination was already decided. Reload the page to see the result.";
  if (nomination.status !== "open") return fail(DECIDED);
  const category = AWARD_CATEGORIES.find((c) => c.key === nomination.category);
  if (!category) return fail("That award no longer exists.");
  const name = await personName(db, nomination.nomineeId);
  const answer = str(fd, "answer");

  if (answer === "decline") {
    if (!(await setAside(db, nomination, nomination.nomineeId))) return fail(DECIDED);
    revalidatePath("/", "layout");
    return succeed(`${name}'s nomination was set aside.`);
  }
  if (answer !== "award") return fail("Choose to give the award or to decline.");
  if (nomination.nomineeId === me.id) return fail("Someone else on the ExCom has to give you an award.");
  const caption = str(fd, "caption");
  if (caption.length < 10 || caption.length > 400) return fail("Write what they did to earn it.", { caption: "Between 10 and 400 characters" });
  const english = needsEnglish(caption);
  if (english) return fail(english, { caption: english });

  // Both checks run again behind the lock: another tab may have decided while this one was open.
  const problem = await db.transaction(async (tx) => {
    await lockAwards(tx, nomination.branchId);
    const winner = await yearWinner(tx, nomination.branchId, category.title, nomination.year);
    if (winner) return `This award already went to ${winner}. Remove that award first to change it.`;
    const [now] = await tx.select({ status: awardNominations.status }).from(awardNominations).where(eq(awardNominations.id, nomination.id)).limit(1);
    if (now?.status !== "open") return DECIDED;
    await tx.insert(awards).values({ branchId: nomination.branchId, userId: nomination.nomineeId, title: category.title, caption, periodMonth: null, periodYear: nomination.year, createdById: me.id });
    await settleNominations(tx, nomination, nomination.nomineeId);
    return null;
  });
  if (problem) return fail(problem);

  const [branch] = await db.select({ yearStartMonth: studentBranches.yearStartMonth }).from(studentBranches).where(eq(studentBranches.id, nomination.branchId)).limit(1);
  const period = branchYear(nomination.year, branch.yearStartMonth).label;
  await logActivity(db, { branchId: nomination.branchId, actorUserId: me.id, action: "award.given", entityType: "user", entityId: nomination.nomineeId, summary: `${name} named ${category.title} for ${period}` });
  await notify(db, [nomination.nomineeId], { branchId: nomination.branchId, kind: "award", title: `You are ${category.title} for ${period}`, body: caption, path: "/awards" }, me.id);
  revalidatePath("/", "layout");
  return succeed(`${name} is ${category.title}.`);
}
