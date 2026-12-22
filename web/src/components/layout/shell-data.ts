import "server-only";
import { cookies } from "next/headers";
import { and, count, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { events } from "@/db/schema";
import type { CurrentUser } from "@/lib/auth";
import { branchRank, canManageBranch, RANK } from "@/lib/permissions";
import { listBranches } from "@/data/branches";
import { volunteerNavCounts } from "@/data/volunteering";
import { unreadCount } from "@/data/notifications";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";
import type { NavGroup, ShellUser } from "./app-shell";

/** What every page's frame needs besides its links: who is signed in and how many notifications wait. */
export async function shellUser(u: CurrentUser): Promise<ShellUser> {
  return { ...toShellUser(u), unread: await unreadCount(u.id) };
}

function toShellUser(u: CurrentUser): Omit<ShellUser, "unread"> {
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
 * Sidebar for a branch, trimmed to what the person can actually use. Everyone gets the four places
 * the branch shares (Home, Events, Tasks, People) and their own record; running the branch is one
 * group of its own: what waits for a decision, the reports and the settings. Pages that belong
 * together share a link and show tabs, so the list stays short enough to know by heart.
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
  const sum = (...n: number[]) => n.reduce((a, b) => a + b, 0) || undefined;

  const main: NavGroup = {
    items: [
      { href: base, label: "Home", icon: "home", exact: true, phone: true },
      {
        href: `${base}/events`,
        label: "Events",
        icon: "calendar",
        phone: true,
        badge: sum(proposed, waiting.registry),
        tabs: [
          { href: `${base}/events`, label: "All events", badge: proposed || undefined },
          { href: `${base}/registry`, label: "Join an event", badge: waiting.registry || undefined },
        ],
      },
      { href: `${base}/board`, label: "Tasks", icon: "board" },
      {
        href: `${base}/members`,
        label: "People",
        icon: "users",
        tabs: [
          { href: `${base}/members`, label: "People" },
          { href: `${base}/teams`, label: "Teams" },
          ...(isManager ? [{ href: `${base}/chapters`, label: "Chapters" }] : []),
        ],
      },
    ],
  };

  // The branch account is the branch itself: it has no record of its own and asks for no letters.
  const mine: NavGroup = { label: "You", items: [] };
  if (!user.isOwner) {
    mine.items.push({
      href: `${base}/volunteer`,
      label: "My volunteering",
      short: "My hours",
      icon: "heart",
      phone: !isManager,
      badge: waiting.feedbackDue || undefined,
      tabs: [
        { href: `${base}/volunteer`, label: "My record", badge: waiting.feedbackDue || undefined },
        { href: `${base}/service-letter`, label: "My letters" },
      ],
    });
  }
  mine.items.push({ href: `${base}/awards`, label: "Awards", icon: "trophy" });

  const run: NavGroup = { label: "Run the branch", items: [] };
  if (isManager || waiting.hours) {
    // Someone who only runs an event sees the queue while there is something in it.
    run.items.push({
      href: `${base}/hours`,
      label: isAdmin ? "Hours and letters" : "Hours to verify",
      short: "Hours",
      icon: "check",
      phone: isManager,
      badge: sum(waiting.hours, isAdmin ? waiting.letters : 0),
      tabs: isAdmin
        ? [
            { href: `${base}/hours`, label: "Hours", badge: waiting.hours || undefined },
            { href: `${base}/service-letters`, label: "Letters", badge: waiting.letters || undefined },
          ]
        : undefined,
    });
  }
  if (isManager) run.items.push({ href: `${base}/reports`, label: "Reports", icon: "chart" });
  if (isAdmin) run.items.push({ href: `${base}/settings`, label: "Settings", icon: "settings" });
  if (user.isOwner) run.items.push({ href: "/owner", label: "Admin console", icon: "shield" });

  return [main, mine, run].filter((g) => g.items.length);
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
