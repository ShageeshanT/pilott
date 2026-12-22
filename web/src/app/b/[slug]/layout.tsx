import { redirect } from "next/navigation";
import { signOut } from "@/actions/auth";
import { ClerkRoot } from "@/components/auth/clerk-root";
import { AppShell } from "@/components/layout/app-shell";
import { branchNav, branchShortName, sidebarCollapsed, shellUser } from "@/components/layout/shell-data";
import { getBranchContext } from "@/lib/branch-context";
import { hasBranchLogo } from "@/lib/chapter-logos";

export default async function BranchLayout({ children, params }: LayoutProps<"/b/[slug]">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  // New members fill in their profile once before landing in the workspace.
  if (!ctx.user.onboardedAt) redirect("/welcome");
  const [nav, collapsed, me] = await Promise.all([branchNav(ctx.user, ctx.branch), sidebarCollapsed(), shellUser(ctx.user)]);
  return (
    <ClerkRoot>
      <AppShell
        user={me}
        nav={nav}
        title={branchShortName(ctx.branch.name)}
        branchLogo={hasBranchLogo(ctx.branch.name)}
        defaultCollapsed={collapsed}
        signOutAction={signOut}
        wide
        search={{ branchSlug: ctx.branch.slug }}
        propose={ctx.canCreateEvent ? { branchId: ctx.branch.id, branchSlug: ctx.branch.slug, chapters: ctx.myChapters } : undefined}
      >
        {children}
      </AppShell>
    </ClerkRoot>
  );
}
