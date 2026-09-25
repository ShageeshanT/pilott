import "server-only";
import { and, count, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { events, studentBranches } from "@/db/schema";
import type { CurrentUser } from "@/lib/auth";
import { branchIdsOf, branchRole, canManageBranch, ROLE_RANK } from "@/lib/permissions";
import { listBranches } from "@/data/branches";
import type { NavGroup, ShellBranch, ShellContext, ShellUser } from "./app-shell";

export function toShellUser(u: CurrentUser): ShellUser {
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    handle: u.handle,
    email: u.email,
    avatarUrl: u.avatarUrl,
    isOwner: u.isOwner,
    verifiedAt: u.verifiedAt,
    memberStatus: u.memberStatus,
  };
}

/** Branches shown in the switcher: all of them for the owner, otherwise the ones the user belongs to. */
export async function shellBranches(u: CurrentUser): Promise<ShellBranch[]> {
  if (u.isOwner) {
    return (await listBranches()).map((b) => ({ slug: b.slug, name: b.name, university: b.university }));
  }
  const ids = branchIdsOf(u);
  if (!ids.length) return [];
  const db = await getDb();
  return db
    .select({ slug: studentBranches.slug, name: studentBranches.name, university: studentBranches.university })
    .from(studentBranches)
    .where(inArray(studentBranches.id, ids));
}

/**
 * Sidebar for a branch, trimmed to what the person can actually use:
 * everyone gets Home / Events / Tasks / Teams / People; officers also get Chapters and Settings.
 */
export async function branchNav(user: CurrentUser, branch: { id: string; slug: string }): Promise<NavGroup[]> {
  const base = `/b/${branch.slug}`;
  const role = branchRole(user, branch.id);
  const isManager = !!role && ROLE_RANK[role] >= ROLE_RANK.manager;
  const isAdmin = canManageBranch(user, branch.id);

  let proposed = 0;
  if (isManager) {
    const db = await getDb();
    const [row] = await db
      .select({ n: count() })
      .from(events)
      .where(and(eq(events.branchId, branch.id), eq(events.status, "proposed")));
    proposed = row?.n ?? 0;
  }

  const groups: NavGroup[] = [
    {
      items: [
        { href: base, label: "Home", icon: "home", exact: true },
        { href: `${base}/events`, label: "Events", icon: "calendar", badge: proposed || undefined },
        { href: `${base}/board`, label: "Tasks", icon: "board" },
        { href: `${base}/teams`, label: "Teams", icon: "teams" },
        { href: `${base}/members`, label: "People", icon: "users" },
      ],
    },
  ];
  if (isManager) {
    const manage: NavGroup = { label: "Manage", items: [{ href: `${base}/chapters`, label: "Chapters", icon: "layers" }] };
    if (isAdmin) manage.items.push({ href: `${base}/settings`, label: "Branch settings", icon: "settings" });
    groups.push(manage);
  }
  return groups;
}

export function branchContext(branch: { slug: string; name: string; university: string | null }): ShellContext {
  const title = branch.name.replace(/^IEEE\s+Student Branch\s+of\s+/i, "");
  const words = title.split(/\s+/).filter(Boolean);
  const initials = words.length === 1 && words[0].length <= 5 ? words[0].toUpperCase() : words.slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return { eyebrow: "Student branch", title, href: `/b/${branch.slug}`, initials };
}

export const OWNER_NAV: NavGroup[] = [
  {
    label: "Platform",
    items: [
      { href: "/owner", label: "Overview", icon: "home", exact: true },
      { href: "/owner/members", label: "IEEE registry", icon: "database" },
      { href: "/owner/imports", label: "Roster imports", icon: "upload" },
      { href: "/owner/branches", label: "Branches", icon: "building" },
    ],
  },
];
