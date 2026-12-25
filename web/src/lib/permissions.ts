import type { Role, ScopeType } from "@/db/schema";
import type { CurrentUser } from "./auth";

/**
 * Who may do what, following the branch hierarchy:
 *
 *   Student Branch account (owner)      everything, plus the admin console
 *   └ SB ExCom (branch · excom)         the whole branch: chapters, settings, approvals, people
 *     └ Chapter ExCom (chapter · excom) that chapter: its committee, teams and events
 *       └ Event committee (event · excom, Chair / Vice Chair / …)  that event, its teams and tasks
 *         └ Team lead (team · lead)     that team's members and tasks
 *           └ Team member (team · member)  tasks in the team
 *   Volunteer (branch · volunteer)      propose events; no directory, no tasks, no auto-chair
 */
export const RANK = { owner: 100, sbExcom: 80, chapterExcom: 60, eventExcom: 40, lead: 30, member: 20, volunteer: 10 } as const;

/** How much say one role row carries. Used to pick a person's headline role. */
export function rankOf(r: { scopeType: ScopeType; role: Role }): number {
  if (r.role === "owner") return RANK.owner;
  if (r.role === "excom") return r.scopeType === "branch" ? RANK.sbExcom : r.scopeType === "chapter" ? RANK.chapterExcom : RANK.eventExcom;
  if (r.role === "lead") return RANK.lead;
  if (r.role === "member") return RANK.member;
  return RANK.volunteer;
}

export function branchIdsOf(u: CurrentUser): string[] {
  const ids = new Set<string>();
  for (const r of u.roles) if (r.branchId) ids.add(r.branchId);
  return [...ids];
}

export function isInBranch(u: CurrentUser, branchId: string) {
  return u.isOwner || u.roles.some((r) => r.branchId === branchId);
}

/** The highest rank the user holds anywhere inside a branch (0 when they are not in it). */
export function branchRank(u: CurrentUser, branchId: string): number {
  if (u.isOwner) return RANK.owner;
  let best = 0;
  for (const r of u.roles) if (r.branchId === branchId) best = Math.max(best, rankOf(r));
  return best;
}

function holds(u: CurrentUser, scopeType: ScopeType, scopeId: string, role?: Role) {
  return u.roles.some((r) => r.scopeType === scopeType && r.scopeId === scopeId && (!role || r.role === role));
}

/** On the Student Branch executive committee (or the branch account itself). */
export function isBranchExcom(u: CurrentUser, branchId: string) {
  return u.isOwner || holds(u, "branch", branchId, "excom");
}

export function isChapterExcom(u: CurrentUser, chapterId: string) {
  return holds(u, "chapter", chapterId, "excom");
}

/** Chair, Vice Chair or any other seat on the event's organizing committee. */
export function isEventExcom(u: CurrentUser, eventId: string) {
  return holds(u, "event", eventId, "excom");
}

export function isTeamLead(u: CurrentUser, teamId: string) {
  return holds(u, "team", teamId, "lead");
}

export function isTeamMember(u: CurrentUser, teamId: string) {
  return holds(u, "team", teamId);
}

export const canManageBranch = isBranchExcom;

export function canManageChapter(u: CurrentUser, branchId: string, chapterId: string) {
  return canManageBranch(u, branchId) || isChapterExcom(u, chapterId);
}

/**
 * A collab is organised by several chapters (`chapterIds`, from event_chapters); the ExCom of any
 * of them counts. Rows that only carry the single `chapterId` still work.
 */
type ChapterScoped = { chapterId: string | null; chapterIds?: string[] };

function onAChapterExcom(u: CurrentUser, scope: ChapterScoped) {
  const ids = scope.chapterIds ?? (scope.chapterId ? [scope.chapterId] : []);
  return ids.some((id) => isChapterExcom(u, id));
}

/** Runs the event: SB ExCom, the ExCom of a chapter organising it, or the event's own committee. */
export function canManageEvent(u: CurrentUser, ev: ChapterScoped & { id: string; branchId: string; leadUserId: string | null }) {
  if (isEventExcom(u, ev.id) || ev.leadUserId === u.id) return true;
  if (isVolunteerOnly(u, ev.branchId)) return false;
  return canManageBranch(u, ev.branchId) || onAChapterExcom(u, ev);
}

/** Names the event Chair: Student Branch account, SB ExCom, or the ExCom of a chapter organising it. Not the event OC. */
export function canAppointEventChair(u: CurrentUser, ev: ChapterScoped & { branchId: string }) {
  return canManageBranch(u, ev.branchId) || onAChapterExcom(u, ev);
}

/**
 * Approving, cancelling or deleting an event is only the Student Branch account.
 * SB and chapter ExCom may propose and then run the event; they cannot approve their own (or anyone else's) proposal.
 */
export function canApproveEvent(u: CurrentUser, _ev?: ChapterScoped & { branchId: string }) {
  return u.isOwner;
}

export function canManageTeam(u: CurrentUser, team: ChapterScoped & { id: string; branchId: string; eventId?: string | null }) {
  return (
    canManageBranch(u, team.branchId) ||
    onAChapterExcom(u, team) ||
    (team.eventId ? isEventExcom(u, team.eventId) : false) ||
    isTeamLead(u, team.id)
  );
}

/** Anyone in the branch can propose an event; it waits for the Student Branch account to approve it. */
export function canPropose(u: CurrentUser, branchId: string) {
  return isInBranch(u, branchId);
}

/** No team, chapter, or branch seat — only the default volunteer row (or nothing but membership). */
export function isVolunteerOnly(u: CurrentUser, branchId: string) {
  return !u.isOwner && branchRank(u, branchId) <= RANK.volunteer;
}

/** The People directory, roster, and other members' profiles. */
export function canSeePeopleDirectory(u: CurrentUser, branchId: string) {
  return !isVolunteerOnly(u, branchId);
}

/**
 * Names on an event's committee, teams, and registry OC.
 * Managers always see them. A volunteer only sees them after they are on that OC.
 */
export function canSeeEventPeople(
  u: CurrentUser,
  ev: ChapterScoped & { id: string; branchId: string; leadUserId?: string | null },
  onThisOc: boolean,
) {
  if (u.isOwner || canManageBranch(u, ev.branchId) || onAChapterExcom(u, ev) || isEventExcom(u, ev.id) || ev.leadUserId === u.id) return true;
  return onThisOc;
}

/** Adding tasks and the like needs a real seat: team member or above. */
export function canContribute(u: CurrentUser, branchId: string) {
  return branchRank(u, branchId) >= RANK.member;
}

export function canEditTask(
  u: CurrentUser,
  task: { branchId: string; createdById: string | null; assigneeUserId: string | null; teamId: string | null; eventId?: string | null },
  eventLeadId?: string | null,
) {
  return (
    canManageBranch(u, task.branchId) ||
    task.createdById === u.id ||
    task.assigneeUserId === u.id ||
    (task.teamId ? isTeamLead(u, task.teamId) : false) ||
    (task.eventId ? isEventExcom(u, task.eventId) : false) ||
    (eventLeadId ? eventLeadId === u.id : false)
  );
}
