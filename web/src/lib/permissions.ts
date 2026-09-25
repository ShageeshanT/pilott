import type { Role } from "@/db/schema";
import type { CurrentUser } from "./auth";

export const ROLE_RANK: Record<Role, number> = {
  owner: 100,
  admin: 80,
  manager: 60,
  lead: 40,
  member: 20,
  volunteer: 10,
};

export function branchIdsOf(u: CurrentUser): string[] {
  const ids = new Set<string>();
  for (const r of u.roles) if (r.branchId) ids.add(r.branchId);
  return [...ids];
}

export function isInBranch(u: CurrentUser, branchId: string) {
  return u.isOwner || u.roles.some((r) => r.branchId === branchId);
}

/** Highest role the user holds anywhere inside a branch. */
export function branchRole(u: CurrentUser, branchId: string): Role | null {
  if (u.isOwner) return "owner";
  let best: Role | null = null;
  for (const r of u.roles) {
    if (r.branchId !== branchId) continue;
    if (!best || ROLE_RANK[r.role] > ROLE_RANK[best]) best = r.role;
  }
  return best;
}

export function isBranchAdmin(u: CurrentUser, branchId: string) {
  return u.isOwner || u.roles.some((r) => r.scopeType === "branch" && r.scopeId === branchId && r.role === "admin");
}

export function isChapterManager(u: CurrentUser, chapterId: string) {
  return u.roles.some((r) => r.scopeType === "chapter" && r.scopeId === chapterId && r.role === "manager");
}

export function isTeamLead(u: CurrentUser, teamId: string) {
  return u.roles.some((r) => r.scopeType === "team" && r.scopeId === teamId && r.role === "lead");
}

export function isTeamMember(u: CurrentUser, teamId: string) {
  return u.roles.some((r) => r.scopeType === "team" && r.scopeId === teamId);
}

export const canManageBranch = isBranchAdmin;

export function canManageChapter(u: CurrentUser, branchId: string, chapterId: string) {
  return canManageBranch(u, branchId) || isChapterManager(u, chapterId);
}

export function canManageTeam(u: CurrentUser, team: { id: string; branchId: string; chapterId: string | null }) {
  return (
    canManageBranch(u, team.branchId) ||
    (team.chapterId ? isChapterManager(u, team.chapterId) : false) ||
    isTeamLead(u, team.id)
  );
}

export function canManageEvent(
  u: CurrentUser,
  ev: { id: string; branchId: string; chapterId: string | null; leadUserId: string | null },
) {
  return (
    canManageBranch(u, ev.branchId) ||
    (ev.chapterId ? isChapterManager(u, ev.chapterId) : false) ||
    ev.leadUserId === u.id
  );
}

/** Approving / scheduling / cancelling needs branch admin or the chapter's manager. */
export function canApproveEvent(u: CurrentUser, ev: { branchId: string; chapterId: string | null }) {
  return canManageBranch(u, ev.branchId) || (ev.chapterId ? isChapterManager(u, ev.chapterId) : false);
}

/** Anyone with a real role in the branch (not just volunteer) can propose events and add tasks. */
export function canContribute(u: CurrentUser, branchId: string) {
  const role = branchRole(u, branchId);
  return !!role && ROLE_RANK[role] >= ROLE_RANK.member;
}

export function canEditTask(
  u: CurrentUser,
  task: { branchId: string; createdById: string | null; assigneeUserId: string | null; teamId: string | null },
  eventLeadId?: string | null,
) {
  return (
    canManageBranch(u, task.branchId) ||
    task.createdById === u.id ||
    task.assigneeUserId === u.id ||
    (task.teamId ? isTeamLead(u, task.teamId) : false) ||
    (eventLeadId ? eventLeadId === u.id : false)
  );
}
