import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { eventChapters, teams } from "@/db/schema";
import { avatarFields, type AvatarUser } from "@/components/ui/avatar";
import { describeRole, MEMBERSHIP_STATUS_LABELS } from "@/lib/constants";
import { hasSociety } from "@/lib/societies";
import { fullName } from "@/lib/utils";
import { currentYear, standingOf, STANDINGS, type Standing } from "@/lib/year";
import { listBranchPeople, type NamedRole, type PersonRow } from "./people";
import { activeEventsByPerson, hoursByPerson } from "./stats";

/** The People page and its CSV read the same filters from the address, so both always list the same people. */
export const SHOW = ["limit", "excom", "verified", "unverified"] as const;
export type Show = (typeof SHOW)[number];
export type ChapterChoice = { id: string; slug: string; code: string; society: string };
export type PeopleFilter = { q: string; chapter: ChapterChoice | null; standing: Standing | null; show: Show | null };

/** Anything unknown in the address counts as "not set". */
export function readPeopleFilter(get: (key: string) => unknown, chapters: ChapterChoice[], hasLimit: boolean): PeopleFilter {
  const text = (key: string) => {
    const v = get(key);
    return typeof v === "string" ? v.trim() : "";
  };
  const show = SHOW.find((s) => s === text("show")) ?? null;
  return {
    q: text("q").slice(0, 100),
    chapter: chapters.find((c) => c.slug === text("chapter")) ?? null,
    standing: STANDINGS.find((s) => s === text("standing")) ?? null,
    show: show === "limit" && !hasLimit ? null : show,
  };
}

export type Person = PersonRow & {
  /** Verified hours this branch year, and what that makes them. */
  hours: number;
  standing: Standing;
  /** The events they are on right now. */
  activeEvents: string[];
  atLimit: boolean;
  /** The Student Branch's own account. It is not a person, so it has no hours, standing or limit. */
  isBranchAccount: boolean;
};

type BranchRules = { id: string; yearStartMonth: number; hoursGoal: number; maxActiveEvents: number };

export async function findPeople(branch: BranchRules, filter: PeopleFilter, opts: { /** Member numbers are for the ExCom only. */ searchNumbers: boolean }) {
  const year = currentYear(branch.yearStartMonth);
  const [rows, hours, active, scopes] = await Promise.all([
    listBranchPeople(branch.id),
    hoursByPerson(branch.id, year),
    activeEventsByPerson(branch.id),
    filter.chapter ? chapterScopes(filter.chapter.id) : null,
  ]);
  const everyone: Person[] = rows.map((p) => {
    const verified = hours.get(p.user.id)?.verified ?? 0;
    const activeEvents = [...(active.get(p.user.id)?.values() ?? [])].sort();
    const isBranchAccount = p.headline === "owner";
    return {
      ...p,
      hours: verified,
      standing: standingOf(verified, branch.hoursGoal),
      activeEvents,
      atLimit: !isBranchAccount && branch.maxActiveEvents > 0 && activeEvents.length >= branch.maxActiveEvents,
      isBranchAccount,
    };
  });

  const q = filter.q.toLowerCase().replace(/\s+/g, " ");
  const { chapter } = filter;
  const people = everyone.filter((p) => {
    if (filter.standing && (p.isBranchAccount || p.standing !== filter.standing)) return false;
    if (filter.show === "limit" && !p.atLimit) return false;
    if (filter.show === "excom" && !p.roles.some((r) => r.role === "excom" && r.scopeType !== "event")) return false;
    if (filter.show === "verified" && !p.user.verifiedAt) return false;
    if (filter.show === "unverified" && (p.user.verifiedAt || p.isBranchAccount)) return false;
    if (chapter && scopes && !p.roles.some((r) => r.scopeId && scopes.has(r.scopeId)) && !hasSociety(p.societies, chapter.society)) return false;
    if (!q) return true;
    const u = p.user;
    return [fullName(u), opts.searchNumbers && u.email, u.handle && `@${u.handle}`, u.headline, u.degreeProgram, opts.searchNumbers && u.ieeeMemberNumber].filter(Boolean).join(" ").toLowerCase().replace(/\s+/g, " ").includes(q);
  });
  return { year, everyone, people };
}

/** Where someone can hold a seat that counts as being with a chapter: its ExCom, its teams, and the events it organises. */
async function chapterScopes(chapterId: string) {
  const db = await getDb();
  const [teamRows, eventRows] = await Promise.all([
    db.select({ id: teams.id }).from(teams).where(eq(teams.chapterId, chapterId)),
    db.select({ id: eventChapters.eventId }).from(eventChapters).where(eq(eventChapters.chapterId, chapterId)),
  ]);
  return new Set([chapterId, ...teamRows.map((t) => t.id), ...eventRows.map((e) => e.id)]);
}

const SCOPE_ORDER: Record<string, number> = { branch: 0, chapter: 1, event: 2, team: 3 };

/** Their seats, the most senior first. Being a volunteer is not one. */
export function seatsOf(roles: NamedRole[]) {
  return roles
    .filter((r) => r.role !== "volunteer")
    .sort((a, b) => SCOPE_ORDER[a.scopeType] - SCOPE_ORDER[b.scopeType] || Number(b.role === "lead") - Number(a.role === "lead"))
    .map(describeRole);
}

/** Paid, unpaid, or why we cannot tell yet. */
export function membershipOf(p: Person) {
  if (p.isBranchAccount) return null;
  if (!p.user.verifiedAt) return p.user.ieeeMemberNumber ? "Not verified" : "Not on the roster";
  return p.user.memberStatus === "unknown" ? null : MEMBERSHIP_STATUS_LABELS[p.user.memberStatus];
}

/** One line of the People page. Only what is shown goes to the browser. */
export type DirectoryPerson = {
  id: string;
  name: string;
  avatar: AvatarUser;
  handle: string | null;
  contact: string;
  /** Only for people who can appoint: the appoint form shows it. */
  email: string | null;
  seats: string[];
  membership: string | null;
  hours: number;
  standing: Standing;
  activeEvents: string[];
  atLimit: boolean;
  isBranchAccount: boolean;
};

export function toDirectoryPerson(p: Person, canManage: boolean): DirectoryPerson {
  return {
    id: p.user.id,
    name: fullName(p.user),
    avatar: avatarFields(p.user),
    handle: p.user.handle,
    contact: p.user.handle ? `@${p.user.handle}` : canManage ? p.user.email : "",
    email: canManage ? p.user.email : null,
    seats: seatsOf(p.roles),
    membership: membershipOf(p),
    hours: p.hours,
    standing: p.standing,
    activeEvents: p.activeEvents,
    atLimit: p.atLimit,
    isBranchAccount: p.isBranchAccount,
  };
}
