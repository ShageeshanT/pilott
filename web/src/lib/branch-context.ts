import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { getBranchBySlug } from "@/data/branches";
import { chaptersNamed } from "@/data/chapters";
import { requireUser } from "./auth";
import { branchMayCreateEvents } from "./billing";
import { branchRank, canManageBranch, isInBranch, RANK } from "./permissions";

/**
 * Loads the branch for a /b/[slug] route and checks the signed-in user belongs to it.
 * The Student Branch account can open any branch. Others are sent to the join page.
 */
export const getBranchContext = cache(async (slug: string) => {
  // Both reads start together: one round trip to the database instead of two in a row.
  const [user, branch] = await Promise.all([requireUser(), getBranchBySlug(slug)]);
  if (!branch) notFound();
  if (!isInBranch(user, branch.id)) redirect(`/no-branch?branch=${branch.slug}`);
  const rank = branchRank(user, branch.id);
  const seats = user.roles.filter((r) => r.branchId === branch.id && r.scopeType === "chapter" && r.role === "excom" && r.scopeId).map((r) => r.scopeId!);
  return {
    user,
    branch,
    rank,
    /** SB ExCom or the branch account: settings, chapters, approvals, people */
    isAdmin: canManageBranch(user, branch.id),
    /** SB ExCom and chapter ExCom */
    isManager: rank >= RANK.chapterExcom,
    /** anyone with a real seat (team member or above) */
    canContribute: rank >= RANK.member,
    /** everyone in the branch may propose an event */
    canPropose: rank >= RANK.volunteer,
    /** Same as canPropose, and the branch subscription allows a new event when Polar is on. */
    canCreateEvent: rank >= RANK.volunteer && (await branchMayCreateEvents(branch.id, user.isOwner)),
    /** The chapters this person is an officer of. A new event starts out under the first one. */
    myChapters: seats.length ? await chaptersNamed(seats) : [],
    base: `/b/${branch.slug}`,
  };
});
