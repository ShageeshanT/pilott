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
  Loader2,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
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
import { Button } from "@/components/ui/button";
import { Logo, LogoMark } from "@/components/ui/logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { QuickEventDialog } from "@/components/features/quick-event-dialog";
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
  propose,
}: {
  user: ShellUser;
  nav: NavGroup[];
  /** Shown in the phone top bar. */
  title: string;
  defaultCollapsed?: boolean;
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
  wide?: boolean;
  /** When set, a Propose button stays in the sidebar and the phone bar. */
  propose?: { branchId: string; branchSlug: string };
}) {
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [signingOut, startSignOut] = React.useTransition();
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
    <div className="relative flex h-dvh overflow-hidden bg-canvas">
      {/* The flight path: the whole mark as one hairline across the top of the app. */}
      <div aria-hidden className="brand-line pointer-events-none absolute inset-x-0 top-0 z-50 h-px opacity-70" />
      {mobileOpen ? <div className="fixed inset-0 z-30 bg-scrim/70 backdrop-blur-[2px] animate-fade-in md:hidden" onClick={closeMobile} /> : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[240px] flex-col border-r border-line bg-canvas transition-[transform,width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:static md:translate-x-0",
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
        <div className={cn("flex h-12 shrink-0 items-center border-b border-line", c ? "justify-center" : "justify-between pl-4 pr-2")}>
          {c ? (
            <Link href="/" title="Pilott" aria-label="Pilott home">
              <LogoMark size="sm" />
            </Link>
          ) : (
            <Logo href="/" height={22} />
          )}
          {!c ? (
            <button type="button" onClick={closeMobile} className="inline-flex size-7 items-center justify-center rounded-md text-ink-muted hover:bg-hover hover:text-ink md:hidden" aria-label="Close menu">
              <X className="size-4" />
            </button>
          ) : null}
        </div>

        {propose ? (
          <div className={cn("shrink-0 px-2 pt-2", c && "flex justify-center")}>
            <QuickEventDialog
              branchId={propose.branchId}
              branchSlug={propose.branchSlug}
              trigger={
                <Button variant="gradient" size={c ? "icon-sm" : "sm"} className={c ? undefined : "w-full"} aria-label="Propose an event" title="Propose an event">
                  <Plus />
                  {c ? null : "Propose"}
                </Button>
              }
            />
          </div>
        ) : null}

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-2 pt-2.5">
          {nav.map((group, gi) => (
            <div key={group.label ?? gi}>
              {group.label ? <Divider collapsed={c} label={group.label} /> : gi > 0 ? <Divider collapsed={c} /> : null}
              <nav className="space-y-px px-2" aria-label={group.label ?? "Main"}>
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
              className="hidden size-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-hover hover:text-ink md:inline-flex"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="size-4" />
            </button>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn("flex min-w-0 items-center gap-2 rounded-md text-left transition-colors hover:bg-hover", c ? "p-1" : "flex-1 px-2 py-1.5")}
              title={c ? fullName(user) : undefined}
              aria-label="Account menu"
            >
              <Avatar user={user} size="sm" />
              {!c ? (
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold leading-tight">{fullName(user)}</span>
                  <span className="mt-0.5 block truncate font-mono text-[10px] leading-tight text-ink-muted">{user.handle ? `@${user.handle}` : user.email}</span>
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
              {/* Not a <form>: Radix closes the menu on pointer-up, before a submit button inside it would get its click. */}
              <DropdownMenuItem
                disabled={signingOut}
                onSelect={(e) => {
                  e.preventDefault();
                  startSignOut(async () => {
                    await signOutAction();
                  });
                }}
              >
                {signingOut ? <Loader2 className="animate-spin" /> : <LogOut />} {signingOut ? "Signing out…" : "Sign out"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {!c ? (
            <button
              type="button"
              onClick={toggle}
              className="hidden size-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-hover hover:text-ink md:inline-flex"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="size-4" />
            </button>
          ) : null}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-line bg-canvas px-3 md:hidden">
          <button type="button" className="inline-flex size-8 items-center justify-center rounded-md hover:bg-hover" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <LogoMark size="xs" />
          <span className="label-mono truncate text-ink-secondary">{title}</span>
          <div className="ml-auto flex items-center gap-2">
            {propose ? (
              <QuickEventDialog
                branchId={propose.branchId}
                branchSlug={propose.branchSlug}
                trigger={
                  <Button variant="gradient" size="icon-sm" aria-label="Propose an event">
                    <Plus />
                  </Button>
                }
              />
            ) : null}
            <Link href={`/u/${user.handle ?? user.id}`} aria-label="My profile">
              <Avatar user={user} size="sm" />
            </Link>
          </div>
        </header>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
          <main className={cn("mx-auto w-full px-3.5 py-4 sm:px-5 lg:px-7 lg:py-6", wide ? "max-w-[1360px]" : "max-w-6xl")}>{children}</main>
        </div>
      </div>
    </div>
  );
}

function Divider({ collapsed, label }: { collapsed: boolean; label?: string }) {
  if (collapsed || !label) return <div className="mx-3 my-2.5 h-px bg-line" />;
  return (
    <p className="label-mono mt-4 flex items-center gap-2 px-4 pb-1.5 text-[9.5px] text-ink-muted">
      {label}
      <span aria-hidden className="h-px flex-1 bg-line" />
    </p>
  );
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
        "group/link relative flex items-center gap-2.5 rounded-md text-[13px] font-medium transition-colors duration-200",
        active ? "bg-hover text-ink" : "text-ink-secondary hover:bg-hover/60 hover:text-ink",
        collapsed ? "mx-auto size-9 justify-center" : "w-full px-2.5 py-[7px]",
      )}
    >
      {/* Active marker: a short bar that grows in from the rail. */}
      <span aria-hidden className={cn("absolute left-0 top-1/2 w-0.5 -translate-y-1/2 rounded-full bg-primary-text transition-[height,opacity] duration-300 ease-[var(--ease-glide)]", active ? "h-4 opacity-100" : "h-0 opacity-0 group-hover/link:h-2 group-hover/link:opacity-60")} />
      <Icon className={cn("size-4 shrink-0 transition-colors", active ? "text-primary-text" : "text-ink-muted group-hover/link:text-ink-secondary")} />
      {!collapsed ? <span className="flex-1 truncate">{item.label}</span> : null}
      {item.badge ? (
        collapsed ? (
          <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-accent ring-2 ring-canvas" />
        ) : (
          <span className="rounded-xs bg-accent-bg px-1.5 font-mono text-[10px] font-medium leading-[17px] text-accent-text">{item.badge}</span>
        )
      ) : null}
    </Link>
  );
}
