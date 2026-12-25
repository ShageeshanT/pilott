import { redirect } from "next/navigation";
import { signOut } from "@/actions/auth";
import { AppShell } from "@/components/layout/app-shell";
import { branchNav, branchShortName, sidebarCollapsed, toShellUser } from "@/components/layout/shell-data";
import { getBranchContext } from "@/lib/branch-context";

export default async function BranchLayout({ children, params }: LayoutProps<"/b/[slug]">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  // New members fill in their profile once before landing in the workspace.
  if (!ctx.user.onboardedAt) redirect("/welcome");
  const [nav, collapsed] = await Promise.all([branchNav(ctx.user, ctx.branch), sidebarCollapsed()]);
  return (
    <AppShell
      user={toShellUser(ctx.user)}
      nav={nav}
      title={branchShortName(ctx.branch.name)}
      defaultCollapsed={collapsed}
      signOutAction={signOut}
      wide
      propose={ctx.canCreateEvent ? { branchId: ctx.branch.id, branchSlug: ctx.branch.slug, canApproveNow: ctx.user.isOwner } : undefined}
    >
      {children}
    </AppShell>
  );
}
