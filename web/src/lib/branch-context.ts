import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { getBranchBySlug } from "@/data/branches";
import { requireUser } from "./auth";
import { branchRank, canManageBranch, isInBranch, RANK } from "./permissions";

/**
 * Loads the branch for a /b/[slug] route and checks the signed-in user belongs to it.
 * The Student Branch account can open any branch. Others are sent to the join page.
 */
export const getBranchContext = cache(async (slug: string) => {
  const user = await requireUser();
  const branch = await getBranchBySlug(slug);
  if (!branch) notFound();
  if (!isInBranch(user, branch.id)) redirect(`/no-branch?branch=${branch.slug}`);
  const rank = branchRank(user, branch.id);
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
    base: `/b/${branch.slug}`,
  };
});
