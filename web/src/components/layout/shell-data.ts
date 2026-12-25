import "server-only";
import { cookies } from "next/headers";
import { and, count, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { events } from "@/db/schema";
import type { CurrentUser } from "@/lib/auth";
import { branchRank, canManageBranch, RANK } from "@/lib/permissions";
import { listBranches } from "@/data/branches";
import { volunteerNavCounts } from "@/data/volunteering";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";
import type { NavGroup, NavItem, ShellUser } from "./app-shell";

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

/** The sidebar remembers whether it was collapsed. */
export async function sidebarCollapsed() {
  return (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";
}

/** Short name for a branch in the sidebar: "IEEE Student Branch of SLIIT" → "SLIIT". */
export function branchShortName(name: string) {
  return name.replace(/^IEEE\s+Student Branch\s+of\s+/i, "");
}

/**
 * Sidebar for a branch, trimmed to what the person can actually use:
 * everyone gets Home / Events / Tasks / Teams / People and their own volunteering pages; SB and
 * chapter ExCom also get Manage; the Student Branch account also gets a link to the admin console.
 */
export async function branchNav(user: CurrentUser, branch: { id: string; slug: string }): Promise<NavGroup[]> {
  const base = `/b/${branch.slug}`;
  const isManager = branchRank(user, branch.id) >= RANK.chapterExcom;
  const isAdmin = canManageBranch(user, branch.id);

  const db = isManager ? await getDb() : null;
  const [proposedRow, waiting] = await Promise.all([
    db
      ? db
          .select({ n: count() })
          .from(events)
          .where(and(eq(events.branchId, branch.id), eq(events.status, "proposed")))
          .then((rows) => rows[0])
      : Promise.resolve(undefined),
    volunteerNavCounts(branch.id, user),
  ]);
  const proposed = proposedRow?.n ?? 0;

  const volunteerOnly = !user.isOwner && branchRank(user, branch.id) <= RANK.volunteer;
  const mainItems: NavItem[] = [
    { href: base, label: "Home", icon: "home", exact: true, badge: waiting.toVerify || undefined },
    { href: `${base}/events`, label: "Events", icon: "calendar", badge: proposed || undefined },
  ];
  if (!volunteerOnly) {
    mainItems.push(
      { href: `${base}/board`, label: "Tasks", icon: "board" },
      { href: `${base}/teams`, label: "Teams", icon: "teams" },
      { href: `${base}/members`, label: "People", icon: "users" },
    );
  }
  const groups: NavGroup[] = [{ items: mainItems }];
  // The branch account is the branch itself: it has no record of its own and asks for no letters.
  const volunteering: NavGroup = { label: "Volunteering", items: [] };
  if (!user.isOwner) volunteering.items.push({ href: `${base}/volunteer`, label: "My volunteering", icon: "heart", badge: waiting.feedbackDue || undefined });
  volunteering.items.push({ href: `${base}/registry`, label: "Project registry", icon: "folder", badge: waiting.registry || undefined });
  if (!user.isOwner) volunteering.items.push({ href: `${base}/service-letter`, label: "Service letter", icon: "letter" });
  volunteering.items.push({ href: `${base}/awards`, label: "Awards", icon: "trophy" });
  groups.push(volunteering);

  if (isManager) {
    const manage: NavGroup = { label: "Manage", items: [{ href: `${base}/chapters`, label: "Chapters", icon: "layers" }] };
    if (isAdmin) {
      manage.items.push({ href: `${base}/service-letters`, label: "Letter requests", icon: "inbox", badge: waiting.letters || undefined });
      manage.items.push({ href: `${base}/settings`, label: "Settings", icon: "settings" });
    }
    groups.push(manage);
  }
  if (user.isOwner) {
    groups.push({ label: "Student Branch", items: [{ href: "/owner", label: "Admin console", icon: "shield" }] });
  }
  return groups;
}

/** Sidebar for the admin console, with a way back into each branch workspace. */
export async function ownerNav(): Promise<NavGroup[]> {
  const branches = await listBranches();
  return [
    {
      items: [
        { href: "/owner", label: "Overview", icon: "home", exact: true },
        { href: "/owner/members", label: "IEEE registry", icon: "database" },
        { href: "/owner/imports", label: "Roster imports", icon: "upload" },
        { href: "/owner/branches", label: "Branches", icon: "building" },
      ],
    },
    {
      label: "Workspace",
      items: branches.map((b) => ({ href: `/b/${b.slug}`, label: branchShortName(b.name), icon: "layers" as const })),
    },
  ];
}
