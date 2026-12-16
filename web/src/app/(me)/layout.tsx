import { signOut } from "@/actions/auth";
import { AppShell, type NavGroup } from "@/components/layout/app-shell";
import { branchNav, branchShortName, ownerNav, sidebarCollapsed, toShellUser } from "@/components/layout/shell-data";
import { getBranchBySlug } from "@/data/branches";
import { requireUser } from "@/lib/auth";
import { branchMayCreateEvents } from "@/lib/billing";
import { canManageBranch, isInBranch } from "@/lib/permissions";
import { homeFor } from "@/lib/routing";

/** Profile and join pages keep the same sidebar as the person's branch, so nothing jumps around. */
export default async function MeLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const [home, collapsed] = await Promise.all([homeFor(user), sidebarCollapsed()]);
  const slug = home.startsWith("/b/") ? home.slice(3) : null;
  const branch = slug ? await getBranchBySlug(slug) : null;

  let nav: NavGroup[];
  let title: string;
  if (branch) {
    nav = await branchNav(user, branch);
    title = branchShortName(branch.name);
  } else if (user.isOwner) {
    nav = await ownerNav();
    title = "Admin console";
  } else {
    nav = [{ items: [{ href: "/no-branch", label: "Join a branch", icon: "building", exact: true }] }];
    title = "Pilott";
  }
  return (
    <AppShell
      user={toShellUser(user)}
      nav={nav}
      title={title}
      defaultCollapsed={collapsed}
      signOutAction={signOut}
      propose={
        branch && isInBranch(user, branch.id) && (await branchMayCreateEvents(branch.id, user.isOwner))
          ? { branchId: branch.id, branchSlug: branch.slug, canApproveNow: canManageBranch(user, branch.id) }
          : undefined
      }
    >
      {children}
    </AppShell>
  );
}
