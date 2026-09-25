import { signOut } from "@/actions/auth";
import { AppShell } from "@/components/layout/app-shell";
import { OWNER_NAV, shellBranches, toShellUser } from "@/components/layout/shell-data";
import { requireOwner } from "@/lib/auth";

export default async function OwnerLayout({ children }: LayoutProps<"/owner">) {
  const user = await requireOwner();
  const branches = await shellBranches(user);
  return (
    <AppShell
      user={toShellUser(user)}
      nav={OWNER_NAV}
      context={{ eyebrow: "Platform", title: "Admin console", href: "/owner", initials: "PL" }}
      branches={branches}
      signOutAction={signOut}
    >
      {children}
    </AppShell>
  );
}
