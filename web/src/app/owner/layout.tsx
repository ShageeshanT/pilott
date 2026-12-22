import { signOut } from "@/actions/auth";
import { ClerkRoot } from "@/components/auth/clerk-root";
import { AppShell } from "@/components/layout/app-shell";
import { ownerNav, sidebarCollapsed, shellUser } from "@/components/layout/shell-data";
import { requireOwner } from "@/lib/auth";

export default async function OwnerLayout({ children }: LayoutProps<"/owner">) {
  const user = await requireOwner();
  const [nav, collapsed, me] = await Promise.all([ownerNav(), sidebarCollapsed(), shellUser(user)]);
  return (
    <ClerkRoot>
      <AppShell user={me} nav={nav} title="Admin console" defaultCollapsed={collapsed} signOutAction={signOut}>
        {children}
      </AppShell>
    </ClerkRoot>
  );
}
