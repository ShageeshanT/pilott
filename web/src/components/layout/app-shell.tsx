"use client";

/**
 * App sidebar, modelled on the Ohshi sidebar: brand row, the workspace links, an optional
 * "Manage" and "Admin" group, and the account chip with the collapse control at the bottom.
 * Collapsed it is a 56px rail of centred icons. The choice is kept in a cookie so the server
 * renders the right width and nothing jumps on load.
 */

import * as React from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  CalendarDays,
  Database,
  FileText,
  FolderOpen,
  HeartHandshake,
  Home,
  Inbox,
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
  Trophy,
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
import { ThemeToggle } from "@/components/ui/theme";
import { QuickEventDialog } from "@/components/features/quick-event-dialog";
import { useClerkSignOut } from "@/components/auth/sign-out-context";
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
  heart: HeartHandshake,
  folder: FolderOpen,
  letter: FileText,
  trophy: Trophy,
  inbox: Inbox,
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
  propose?: { branchId: string; branchSlug: string; canApproveNow?: boolean };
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
  const clerkSignOut = useClerkSignOut();
  return (
    <div className="relative flex h-dvh overflow-hidden bg-canvas">
      {mobileOpen ? <div className="fixed inset-0 z-30 bg-scrim/60 backdrop-blur-[2px] animate-fade-in md:hidden" onClick={closeMobile} /> : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col bg-surface light:shadow-[1px_0_0_var(--color-line)] transition-[transform,width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:static md:translate-x-0 max-md:rounded-r-[28px]",
          c ? "cursor-pointer md:w-[64px]" : "md:w-[244px]",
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
        <div className={cn("flex h-16 shrink-0 items-center", c ? "justify-center" : "justify-between pl-5 pr-3")}>
          {c ? (
            <Link href="/" title="Pilott" aria-label="Pilott home">
              <LogoMark size="sm" />
            </Link>
          ) : (
            <Logo href="/" height={24} />
          )}
          {!c ? (
            <button type="button" onClick={closeMobile} className="inline-flex size-8 items-center justify-center rounded-full bg-raised text-ink-secondary hover:bg-line-strong hover:text-ink md:hidden" aria-label="Close menu">
              <X className="size-4" />
            </button>
          ) : null}
        </div>

        {propose ? (
          <div className={cn("shrink-0 px-3 pt-1", c && "flex justify-center")}>
            <QuickEventDialog
              branchId={propose.branchId}
              branchSlug={propose.branchSlug}
              canApproveNow={propose.canApproveNow}
              trigger={
                <Button variant="gradient" size={c ? "icon" : "md"} className={c ? undefined : "w-full"} aria-label="Propose an event" title="Propose an event">
                  <Plus />
                  {c ? null : propose.canApproveNow ? "New event" : "Propose"}
                </Button>
              }
            />
          </div>
        ) : null}

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-3 pt-3">
          {nav.map((group, gi) => (
            <div key={group.label ?? gi}>
              {group.label ? <Divider collapsed={c} label={group.label} /> : gi > 0 ? <Divider collapsed={c} /> : null}
              <nav className="space-y-0.5 px-3" aria-label={group.label ?? "Main"}>
                {group.items.map((item) => (
                  <SideLink key={item.href} item={item} active={isActive(item)} collapsed={c} onClick={closeMobile} />
                ))}
              </nav>
            </div>
          ))}
        </div>

        {/* Bottom: collapse/expand control and the account chip, same spot in both states. */}
        <div className={cn("mt-auto p-3", c ? "flex flex-col items-center gap-1.5" : "flex items-center gap-1")}>
          {c ? (
            <button
              type="button"
              onClick={toggle}
              className="hidden size-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-raised hover:text-ink md:inline-flex"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="size-4" />
            </button>
          ) : null}
          {c ? <ThemeToggle /> : null}
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn("flex min-w-0 items-center gap-2.5 rounded-2xl text-left transition-colors hover:bg-raised", c ? "p-1" : "flex-1 px-2 py-2")}
              title={c ? fullName(user) : undefined}
              aria-label="Account menu"
            >
              <Avatar user={user} size="sm" />
              {!c ? (
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold leading-tight">{fullName(user)}</span>
                  <span className="mt-0.5 block truncate text-[12px] leading-tight text-ink-muted">{user.handle ? `@${user.handle}` : user.email}</span>
                </span>
              ) : null}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="w-56">
              <div className="px-3 pb-2 pt-1.5">
                <p className="truncate text-[13px] font-semibold">{fullName(user)}</p>
                <p className="truncate text-[12px] text-ink-muted">{user.email}</p>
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
                    // Clerk's cookies live in the browser, so it signs out here before the server
                    // clears the Pilott session and sends the page home.
                    await clerkSignOut?.();
                    await signOutAction();
                  });
                }}
              >
                {signingOut ? <Loader2 className="animate-spin" /> : <LogOut />} {signingOut ? "Signing out…" : "Sign out"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {!c ? <ThemeToggle /> : null}
          {!c ? (
            <button
              type="button"
              onClick={toggle}
              className="hidden size-9 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-raised hover:text-ink md:inline-flex"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="size-4" />
            </button>
          ) : null}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2.5 bg-canvas px-3 md:hidden">
          <button type="button" className="inline-flex size-9 items-center justify-center rounded-full bg-surface hover:bg-raised" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <LogoMark size="xs" />
          <span className="truncate text-[14px] font-semibold">{title}</span>
          <div className="ml-auto flex items-center gap-2">
            {propose ? (
              <QuickEventDialog
                branchId={propose.branchId}
                branchSlug={propose.branchSlug}
                canApproveNow={propose.canApproveNow}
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
          <main className={cn("mx-auto w-full overflow-x-hidden px-3.5 py-4 sm:px-6 lg:px-8 lg:py-7", wide ? "max-w-[1360px]" : "max-w-6xl")}>
            {/* Each top-level block of the page (or its loading skeleton) settles in as it arrives. */}
            <div className="page-in">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}

function Divider({ collapsed, label }: { collapsed: boolean; label?: string }) {
  if (collapsed || !label) return <div className="mx-4 my-3 h-px bg-line-strong/60" />;
  return <p className="caption mt-5 px-6 pb-1.5 text-ink-muted light:text-[11px] light:font-semibold light:uppercase light:tracking-[0.12em]">{label}</p>;
}

function SideLink({ item, active, collapsed, onClick }: { item: NavItem; active: boolean; collapsed: boolean; onClick: () => void }) {
  const Icon = ICONS[item.icon] ?? Home;
  // Pointing at a link (or focusing it) fetches the whole page, data included, so the click that
  // follows usually lands on a finished page instead of a skeleton.
  const [intent, setIntent] = React.useState(false);
  const warm = active ? undefined : () => setIntent(true);
  return (
    <Link
      href={item.href}
      prefetch={intent ? true : null}
      onPointerEnter={warm}
      onFocus={warm}
      onTouchStart={warm}
      onClick={onClick}
      title={item.label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group/link relative flex items-center gap-3 rounded-xl text-[14px] font-medium transition-colors duration-200",
        active ? "bg-raised text-ink light:bg-primary-soft light:text-primary-text" : "text-ink-secondary hover:bg-raised/60 hover:text-ink",
        collapsed ? "mx-auto size-10 justify-center" : "w-full px-3 py-2",
      )}
    >
      <Icon className={cn("size-[18px] shrink-0 transition-colors", active ? "text-ink light:text-primary-text" : "text-ink-muted group-hover/link:text-ink-secondary")} strokeWidth={1.75} />
      {!collapsed ? <span className="flex-1 truncate">{item.label}</span> : null}
      {item.badge ? (
        collapsed ? (
          <span className="absolute right-2 top-2 size-1.5 rounded-full bg-accent ring-2 ring-surface" />
        ) : (
          <span className="rounded-full bg-accent-bg px-2 text-[12px] font-semibold leading-5 text-accent-text">{item.badge}</span>
        )
      ) : null}
      <NavPending />
    </Link>
  );
}

/** A soft glow on the pressed link until the next page takes over. Always rendered, so nothing shifts. */
function NavPending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 rounded-[inherit] bg-primary/10 ring-1 ring-inset ring-primary/40 transition-opacity duration-150",
        pending ? "opacity-100 animate-pulse" : "opacity-0",
      )}
    />
  );
}
