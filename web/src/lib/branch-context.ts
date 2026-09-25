import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { getBranchBySlug } from "@/data/branches";
import { requireUser } from "./auth";
import { branchRole, canManageBranch, isInBranch, ROLE_RANK } from "./permissions";

/**
 * Loads the branch for a /b/[slug] route and checks the signed-in user belongs to it.
 * Owners can open any branch. Others are sent to the join page.
 */
export const getBranchContext = cache(async (slug: string) => {
  const user = await requireUser();
  const branch = await getBranchBySlug(slug);
  if (!branch) notFound();
  if (!isInBranch(user, branch.id)) redirect(`/no-branch?branch=${branch.slug}`);
  const role = branchRole(user, branch.id);
  return {
    user,
    branch,
    role,
    isAdmin: canManageBranch(user, branch.id),
    /** admins and chapter managers */
    isManager: !!role && ROLE_RANK[role] >= ROLE_RANK.manager,
    /** anyone with a real role (team member or above) */
    canContribute: !!role && ROLE_RANK[role] >= ROLE_RANK.member,
    base: `/b/${branch.slug}`,
  };
});
