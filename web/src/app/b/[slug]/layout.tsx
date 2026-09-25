import { signOut } from "@/actions/auth";
import { AppShell } from "@/components/layout/app-shell";
import { branchContext, branchNav, shellBranches, toShellUser } from "@/components/layout/shell-data";
import { getBranchContext } from "@/lib/branch-context";

export default async function BranchLayout({ children, params }: LayoutProps<"/b/[slug]">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  const [nav, branches] = await Promise.all([branchNav(ctx.user, ctx.branch), shellBranches(ctx.user)]);
  return (
    <AppShell
      user={toShellUser(ctx.user)}
      nav={nav}
      context={branchContext(ctx.branch)}
      branches={branches}
      currentSlug={ctx.branch.slug}
      signOutAction={signOut}
      wide
    >
      {children}
    </AppShell>
  );
}
