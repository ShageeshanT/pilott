import { signOut } from "@/actions/auth";
import { AppShell, type NavGroup } from "@/components/layout/app-shell";
import { OWNER_NAV, branchContext, branchNav, shellBranches, toShellUser } from "@/components/layout/shell-data";
import { getBranchBySlug } from "@/data/branches";
import { requireUser } from "@/lib/auth";
import { homeFor } from "@/lib/routing";

/** Profile and join pages keep the same sidebar as the person's branch, so nothing jumps around. */
export default async function MeLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const [branches, home] = await Promise.all([shellBranches(user), homeFor(user)]);
  const slug = home.startsWith("/b/") ? home.slice(3) : null;
  const branch = slug ? await getBranchBySlug(slug) : null;

  let nav: NavGroup[];
  let context;
  if (branch) {
    nav = await branchNav(user, branch);
    context = branchContext(branch);
  } else if (user.isOwner) {
    nav = OWNER_NAV;
    context = { eyebrow: "Platform", title: "Admin console", href: "/owner", initials: "PL" };
  } else {
    nav = [{ items: [{ href: "/no-branch", label: "Join a branch", icon: "building", exact: true }, { href: "/profile", label: "My profile", icon: "user" }] }];
    context = { eyebrow: "Account", title: `${user.firstName} ${user.lastName}`, href: "/profile" };
  }
  return (
    <AppShell user={toShellUser(user)} nav={nav} context={context} branches={branches} currentSlug={branch?.slug} signOutAction={signOut}>
      {children}
    </AppShell>
  );
}
