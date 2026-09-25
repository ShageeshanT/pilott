import { signOut } from "@/actions/auth";
import { AppShell } from "@/components/layout/app-shell";
import { ownerNav, sidebarCollapsed, toShellUser } from "@/components/layout/shell-data";
import { requireOwner } from "@/lib/auth";

export default async function OwnerLayout({ children }: LayoutProps<"/owner">) {
  const user = await requireOwner();
  const [nav, collapsed] = await Promise.all([ownerNav(), sidebarCollapsed()]);
  return (
    <AppShell user={toShellUser(user)} nav={nav} title="Admin console" defaultCollapsed={collapsed} signOutAction={signOut}>
      {children}
    </AppShell>
  );
}
