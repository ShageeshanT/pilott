"use client";

/**
 * App sidebar, modelled on the Ohshi sidebar: brand row, the workspace links, an optional
 * "Manage" and "Admin" group, and the account chip with the collapse control at the bottom.
 * Collapsed it is a 56px rail of centred icons. The choice is kept in a cookie so the server
 * renders the right width and nothing jumps on load.
 */

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  CalendarDays,
  Database,
  Home,
  KanbanSquare,
  Layers,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Upload,
  UserCircle2,
  Users,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Logo, LogoMark } from "@/components/ui/logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";
import { cn, fullName } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  home: Home,
  users: Users,
  layers: Layers,
  teams: UsersRound,
  calendar: CalendarDays,
  board: KanbanSquare,
  settings: Settings,
  building: Building2,
  upload: Upload,
  database: Database,
  user: UserCircle2,
  shield: ShieldCheck,
};

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean; badge?: number };
export type NavGroup = { label?: string; items: NavItem[] };
export type ShellUser = {
  id: string;
  firstName: string;
  lastName: string;
  handle: string | null;
  email: string;
  avatarUrl: string | null;
  isOwner: boolean;
  verifiedAt: Date | null;
  memberStatus: string;
};

function useWideScreen() {
  const [wide, setWide] = React.useState(true);
  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => setWide(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return wide;
}

export function AppShell({
  user,
  nav,
  title,
  defaultCollapsed = false,
  signOutAction,
  children,
  wide,
}: {
  user: ShellUser;
  nav: NavGroup[];
  /** Shown in the phone top bar. */
  title: string;
  defaultCollapsed?: boolean;
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const pathname = usePathname();
  const wideScreen = useWideScreen();
  const c = collapsed && wideScreen;

  // Close the phone drawer when the route changes (derived-state pattern, no effect).
  const [seenPath, setSeenPath] = React.useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setMobileOpen(false);
  }

  const toggle = () => {
    setCollapsed((v) => {
      const next = !v;
      document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
      return next;
    });
  };

  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
  const closeMobile = () => setMobileOpen(false);

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas">
      {mobileOpen ? <div className="fixed inset-0 z-30 bg-ink/40 animate-fade-in md:hidden" onClick={closeMobile} /> : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[240px] flex-col border-r border-line bg-surface transition-[transform,width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:static md:translate-x-0",
          c ? "cursor-pointer md:w-[56px]" : "md:w-[236px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
        title={c ? "Expand sidebar" : undefined}
        onClick={(e) => {
          // On the rail, a click on empty space expands; links and buttons keep their own job.
          if (!c) return;
          if ((e.target as HTMLElement).closest("a, button, input, [role=menu]")) return;
          toggle();
        }}
      >
        {/* Brand row */}
        <div className={cn("flex h-11 shrink-0 items-center", c ? "justify-center" : "justify-between pl-3.5 pr-2")}>
          {c ? (
            <Link href="/" title="Pilott" aria-label="Pilott home">
              <LogoMark size="sm" />
            </Link>
          ) : (
            <Logo href="/" height={24} />
          )}
          {!c ? (
            <button type="button" onClick={closeMobile} className="inline-flex size-7 items-center justify-center rounded-md text-ink-muted hover:bg-ink/[0.06] md:hidden" aria-label="Close menu">
              <X className="size-4" />
            </button>
          ) : null}
        </div>

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-2">
          {nav.map((group, gi) => (
            <div key={group.label ?? gi}>
              {group.label ? <Divider collapsed={c} label={group.label} /> : gi > 0 ? <Divider collapsed={c} /> : null}
              <nav className="space-y-0.5 px-2" aria-label={group.label ?? "Main"}>
                {group.items.map((item) => (
                  <SideLink key={item.href} item={item} active={isActive(item)} collapsed={c} onClick={closeMobile} />
                ))}
              </nav>
            </div>
          ))}
        </div>

        {/* Bottom: collapse/expand control and the account chip, same spot in both states. */}
        <div className={cn("mt-auto border-t border-line p-2", c ? "flex flex-col items-center gap-1" : "flex items-center gap-1")}>
          {c ? (
            <button
              type="button"
              onClick={toggle}
              className="hidden size-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-ink/[0.06] hover:text-ink md:inline-flex"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="size-4" />
            </button>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn("flex min-w-0 items-center gap-2 rounded-lg text-left transition-colors hover:bg-ink/[0.05]", c ? "p-1" : "flex-1 px-2 py-1.5")}
              title={c ? fullName(user) : undefined}
              aria-label="Account menu"
            >
              <Avatar user={user} size="sm" />
              {!c ? (
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold leading-tight">{fullName(user)}</span>
                  <span className="block truncate text-[11.5px] leading-tight text-ink-muted">{user.handle ? `@${user.handle}` : user.email}</span>
                </span>
              ) : null}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="w-56">
              <div className="px-2.5 pb-1.5 pt-1">
                <p className="truncate text-[13px] font-semibold">{fullName(user)}</p>
                <p className="truncate text-[11.5px] text-ink-muted">{user.email}</p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href={`/u/${user.handle ?? user.id}`}>
                  <UserCircle2 /> My profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/profile">
                  <Settings /> Edit profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <form action={signOutAction}>
                <DropdownMenuItem asChild>
                  <button type="submit" className="w-full">
                    <LogOut /> Sign out
                  </button>
                </DropdownMenuItem>
              </form>
            </DropdownMenuContent>
          </DropdownMenu>
          {!c ? (
            <button
              type="button"
              onClick={toggle}
              className="hidden size-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-ink/[0.06] hover:text-ink md:inline-flex"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="size-4" />
            </button>
          ) : null}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-line bg-surface px-3 md:hidden">
          <button type="button" className="inline-flex size-8 items-center justify-center rounded-md hover:bg-ink/[0.06]" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <LogoMark size="xs" />
          <span className="truncate text-[13px] font-semibold">{title}</span>
          <Link href={`/u/${user.handle ?? user.id}`} className="ml-auto" aria-label="My profile">
            <Avatar user={user} size="sm" />
          </Link>
        </header>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
          <main className={cn("mx-auto w-full px-3.5 py-4 sm:px-5 lg:px-6 lg:py-5", wide ? "max-w-[1360px]" : "max-w-6xl")}>{children}</main>
        </div>
      </div>
    </div>
  );
}

function Divider({ collapsed, label }: { collapsed: boolean; label?: string }) {
  if (collapsed || !label) return <div className="mx-3 my-2 h-px bg-line" />;
  return <p className="mt-3 px-4 pb-1 text-[11px] font-medium text-ink-muted">{label}</p>;
}

function SideLink({ item, active, collapsed, onClick }: { item: NavItem; active: boolean; collapsed: boolean; onClick: () => void }) {
  const Icon = ICONS[item.icon] ?? Home;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      title={item.label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-2 rounded-md text-[13px] font-medium transition-colors",
        active ? "bg-ink/[0.07] text-ink" : "text-ink-secondary hover:bg-ink/[0.05] hover:text-ink",
        collapsed ? "mx-auto size-9 justify-center" : "w-full px-2.5 py-[6px]",
      )}
    >
      <Icon className={cn("size-4 shrink-0", active ? "text-primary" : "")} />
      {!collapsed ? <span className="flex-1 truncate">{item.label}</span> : null}
      {item.badge ? (
        collapsed ? (
          <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-accent ring-2 ring-surface" />
        ) : (
          <span className="rounded-full bg-accent-bg px-1.5 text-[10.5px] font-bold leading-[18px] text-accent-text">{item.badge}</span>
        )
      ) : null}
    </Link>
  );
}
