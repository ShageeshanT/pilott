"use client";

/**
 * The frame round every signed-in page: a slim sidebar, a top bar with search, and the page itself
 * as one rounded sheet. On phones the sidebar is a drawer and the main places sit in a bar at the
 * bottom, where a thumb reaches them. Pages that belong together (Events and Open events, or
 * People, Teams and Chapters) share one link in the sidebar and show tabs on top.
 * The sidebar remembers whether it was collapsed in a cookie, so the server renders the right width.
 */

import * as React from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building2,
  CalendarDays,
  CircleCheckBig,
  Database,
  HeartHandshake,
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
  Trophy,
  Upload,
  UserCircle2,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { BranchLogo, BranchSymbol } from "@/components/ui/chapter-logo";
import { Logo, LogoMark } from "@/components/ui/logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LinkTabs } from "@/components/ui/tabs";
import { ThemeToggle } from "@/components/ui/theme";
import { Bell } from "@/components/layout/bell";
import { SearchButton } from "@/components/layout/search-dialog";
import { QuickEventDialog } from "@/components/features/quick-event-dialog";
import { useClerkSignOut } from "@/components/auth/sign-out-context";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";
import { cn, fullName } from "@/lib/utils";

const ICONS = {
  home: Home,
  users: Users,
  layers: Layers,
  calendar: CalendarDays,
  board: KanbanSquare,
  settings: Settings,
  building: Building2,
  upload: Upload,
  database: Database,
  shield: ShieldCheck,
  heart: HeartHandshake,
  trophy: Trophy,
  check: CircleCheckBig,
  chart: BarChart3,
} satisfies Record<string, LucideIcon>;

export type NavTab = { href: string; label: string; badge?: number };
export type NavItem = {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  exact?: boolean;
  badge?: number;
  /** Pages that share this link. Their tabs show on top of each of them. */
  tabs?: NavTab[];
  /** Also in the bar at the bottom of the screen on phones (four at most). */
  phone?: boolean;
  /** Shorter name for that bar. */
  short?: string;
};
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
  /** Notifications not opened yet, shown on the bell. */
  unread: number;
};

const WIDE = "(min-width: 768px)";
function onWidthChange(run: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", run);
  return () => mq.removeEventListener("change", run);
}

const under = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return under(pathname, item.href) || !!item.tabs?.some((t) => under(pathname, t.href));
}

export function AppShell({
  user,
  nav,
  title,
  branchLogo = false,
  defaultCollapsed = false,
  signOutAction,
  children,
  wide,
  propose,
  search,
}: {
  user: ShellUser;
  nav: NavGroup[];
  /** The branch, or "Admin console". Shown in the top bar. */
  title: string;
  /** The branch has its own logo, shown in place of its name. */
  branchLogo?: boolean;
  defaultCollapsed?: boolean;
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
  wide?: boolean;
  /** When set, a "New event" button stays in the top bar. */
  propose?: { branchId: string; branchSlug: string; chapters?: { id: string; name: string }[] };
  /** When set, the search box finds this branch's events, people, teams and chapters. */
  search?: { branchSlug: string };
}) {
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const pathname = usePathname();
  const wideScreen = React.useSyncExternalStore(onWidthChange, () => window.matchMedia(WIDE).matches, () => true);
  const rail = collapsed && wideScreen;

  // Close the phone drawer when the route changes (derived-state pattern, no effect).
  const [seenPath, setSeenPath] = React.useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setMenuOpen(false);
  }

  React.useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const toggle = () => {
    setCollapsed((v) => {
      const next = !v;
      document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
      return next;
    });
  };

  const items = nav.flatMap((g) => g.items);
  const current = items.find((i) => isActive(pathname, i));
  // Tabs belong on the list pages; one event or one team has its own way back.
  const tabs = current?.tabs?.some((t) => t.href === pathname) ? current.tabs : null;
  const phoneItems = items.filter((i) => i.phone);
  const pages = items.flatMap((i) => i.tabs?.map(({ href, label }) => ({ href, label })) ?? [{ href: i.href, label: i.label }]);

  return (
    <div className="shell-bg relative flex h-dvh overflow-hidden print:block print:h-auto print:overflow-visible">
      {menuOpen ? <div className="fixed inset-0 z-30 animate-fade-in bg-scrim/50 backdrop-blur-[2px] md:hidden" onClick={() => setMenuOpen(false)} /> : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[min(300px,86vw)] print:hidden flex-col transition-[transform,width,visibility] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] max-md:rounded-r-[24px] max-md:bg-shell max-md:shadow-[var(--shadow-pop)] md:visible md:static md:translate-x-0",
          rail ? "md:w-[64px]" : "md:w-[232px]",
          menuOpen ? "translate-x-0" : "invisible -translate-x-full",
        )}
      >
        <div className={cn("flex h-14 shrink-0 items-center touch:h-16", rail ? "justify-center" : "justify-between pl-5 pr-2.5")}>
          {rail ? (
            <Link href="/" title="Pilott" aria-label="Pilott home" className="rounded-xl p-1.5 touch:p-2">
              <LogoMark size="sm" />
            </Link>
          ) : (
            <Logo href="/" height={23} />
          )}
          {!rail ? (
            <>
              <IconButton onClick={toggle} label="Collapse sidebar" className="max-md:hidden">
                <PanelLeftClose />
              </IconButton>
              <IconButton onClick={() => setMenuOpen(false)} label="Close menu" className="md:hidden">
                <X />
              </IconButton>
            </>
          ) : null}
        </div>

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-3 pt-1">
          {nav.map((group, gi) => (
            <div key={group.label ?? gi} className={gi ? "mt-4" : undefined}>
              {group.label ? rail ? <div className="mx-5 mb-3 h-px bg-line-strong" /> : <p className="caption px-6 pb-1.5 text-ink-muted">{group.label}</p> : null}
              <nav className="space-y-1 px-3" aria-label={group.label ?? "Main"}>
                {group.items.map((item) => (
                  <SideLink key={item.href} item={item} active={item === current} rail={rail} />
                ))}
              </nav>
            </div>
          ))}
        </div>

        <div className={cn("p-3 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))]", rail && "flex flex-col items-center gap-1.5")}>
          {rail ? (
            <IconButton onClick={toggle} label="Expand sidebar">
              <PanelLeftOpen />
            </IconButton>
          ) : null}
          <AccountMenu user={user} rail={rail} signOutAction={signOutAction} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col print:block">
        <header className="print:hidden flex h-14 shrink-0 items-center gap-2 px-3 md:pl-1 md:pr-3">
          <Link href="/" aria-label="Pilott home" className="flex size-10 shrink-0 items-center justify-center md:hidden">
            <LogoMark size="sm" />
          </Link>
          {branchLogo ? (
            <>
              <BranchLogo plate="rounded-lg px-2.5 py-1.5 max-md:hidden light:bg-transparent" className="h-6" />
              <span className="md:hidden">
                <BranchSymbol />
              </span>
            </>
          ) : null}
          <span className={cn("min-w-0 truncate text-[14.5px] font-semibold md:pl-2", branchLogo && "md:sr-only")}>{title}</span>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {search ? (
              <>
                <SearchButton branchSlug={search.branchSlug} pages={pages} wide shortcut className="mr-1 w-52 max-md:hidden lg:w-72" />
                <SearchButton branchSlug={search.branchSlug} pages={pages} className="md:hidden" />
              </>
            ) : null}
            <ThemeToggle />
            <Bell unread={user.unread} />
            {propose ? (
              <QuickEventDialog
                branchId={propose.branchId}
                branchSlug={propose.branchSlug}
                chapters={propose.chapters}
                trigger={
                  <Button className="ml-1.5 max-md:hidden">
                    <Plus /> New event
                  </Button>
                }
              />
            ) : null}
          </div>
        </header>

        <div className="page-bg relative min-h-0 flex-1 overflow-hidden print:m-0 print:overflow-visible print:rounded-none max-md:rounded-t-[24px] md:mb-3 md:mr-3 md:rounded-[24px]">
          <div className="scrollbar-thin h-full overflow-y-auto print:h-auto print:overflow-visible">
            <main className={cn("mx-auto w-full px-4 py-5 sm:px-6 lg:px-8 lg:py-7", wide ? "max-w-[1320px]" : "max-w-5xl")}>
              {tabs ? <LinkTabs items={tabs.map((t) => ({ href: t.href, label: t.label, badge: t.badge, exact: true }))} /> : null}
              {/* Each top-level block of the page (or its loading skeleton) settles in as it arrives. */}
              <div className="page-in">{children}</div>
            </main>
          </div>
          {/* The sheet's edge is drawn on top, so nothing that scrolls under it covers the line. */}
          <div aria-hidden className="print:hidden pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_var(--color-line)]" />
        </div>

        {phoneItems.length ? (
          <nav aria-label="Quick links" className="print:hidden flex shrink-0 items-stretch justify-around border-t border-line bg-shell px-1 pb-[env(safe-area-inset-bottom)] md:hidden">
            {phoneItems.slice(0, 2).map((item) => (
              <PhoneLink key={item.href} item={item} active={item === current} />
            ))}
            {propose ? (
              <QuickEventDialog
                branchId={propose.branchId}
                branchSlug={propose.branchSlug}
                chapters={propose.chapters}
                trigger={
                  <button type="button" aria-label="New event" className="flex min-h-14 flex-1 items-center justify-center">
                    <span className="grid h-9 w-13 place-items-center rounded-full bg-action text-on-action">
                      <Plus className="size-5" />
                    </span>
                  </button>
                }
              />
            ) : null}
            {phoneItems.slice(2, 3).map((item) => (
              <PhoneLink key={item.href} item={item} active={item === current} />
            ))}
            <button type="button" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen} className="flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11.5px] font-medium text-ink-muted">
              <Menu className="size-5" strokeWidth={1.75} />
              Menu
            </button>
          </nav>
        ) : (
          <button type="button" onClick={() => setMenuOpen(true)} className="print:hidden flex min-h-14 shrink-0 items-center justify-center gap-2 border-t border-line bg-shell text-[13.5px] font-medium text-ink-secondary md:hidden">
            <Menu className="size-5" strokeWidth={1.75} /> Menu
          </button>
        )}
      </div>
    </div>
  );
}

function IconButton({ label, className, children, ...props }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-raised hover:text-ink touch:size-11 [&_svg]:size-[18px]", className)}
      {...props}
    >
      {children}
    </button>
  );
}

function AccountMenu({ user, rail, signOutAction }: { user: ShellUser; rail: boolean; signOutAction: () => Promise<void> }) {
  const [signingOut, startSignOut] = React.useTransition();
  const clerkSignOut = useClerkSignOut();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn("flex min-w-0 items-center gap-2.5 rounded-2xl text-left transition-colors hover:bg-raised", rail ? "p-1" : "w-full px-2 py-2")}
        title={rail ? fullName(user) : undefined}
        aria-label="Account menu"
      >
        <Avatar user={user} size="sm" />
        {!rail ? (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-semibold leading-tight">{fullName(user)}</span>
            <span className="mt-0.5 block truncate text-[12px] leading-tight text-ink-muted">{user.handle ? `@${user.handle}` : user.email}</span>
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-56">
        <div className="px-3 pb-2 pt-1.5">
          <p className="truncate text-[13.5px] font-semibold">{fullName(user)}</p>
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
  );
}

/** Pointing at a link (or focusing it) fetches the whole page, data included, so the click that follows usually lands on a finished page. */
function useWarmLink(active: boolean) {
  const [intent, setIntent] = React.useState(false);
  const warm = active ? undefined : () => setIntent(true);
  return { prefetch: intent ? true : null, onPointerEnter: warm, onFocus: warm, onTouchStart: warm } as const;
}

function SideLink({ item, active, rail }: { item: NavItem; active: boolean; rail: boolean }) {
  const Icon = ICONS[item.icon];
  const warm = useWarmLink(active);
  return (
    <Link
      href={item.href}
      {...warm}
      title={rail ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group/link relative flex items-center gap-3 rounded-[12px] text-[14px] font-medium transition-colors duration-200",
        active ? "bg-line-strong/60 text-ink light:bg-line" : "text-ink-secondary hover:bg-raised/70 hover:text-ink light:hover:bg-line/60",
        rail ? "mx-auto size-10 justify-center" : "min-h-9 w-full px-3 py-1.5 touch:min-h-11",
      )}
    >
      <Icon className={cn("size-[18px] shrink-0 transition-colors", active ? "text-ink" : "text-ink-muted group-hover/link:text-ink-secondary")} strokeWidth={active ? 2 : 1.75} />
      <span className={rail ? "sr-only" : "flex-1 truncate"}>{item.label}</span>
      {item.badge ? (
        rail ? (
          <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-accent ring-2 ring-shell" />
        ) : (
          <span className="rounded-full bg-accent-bg px-2 text-[12px] font-semibold leading-5 tabular-nums text-accent-text">{item.badge}</span>
        )
      ) : null}
      <NavPending />
    </Link>
  );
}

function PhoneLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = ICONS[item.icon];
  const warm = useWarmLink(active);
  return (
    <Link
      href={item.href}
      {...warm}
      aria-current={active ? "page" : undefined}
      className={cn("relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[11.5px] font-medium", active ? "text-ink" : "text-ink-muted")}
    >
      <span className="relative">
        <Icon className="size-5" strokeWidth={active ? 2.1 : 1.75} />
        {item.badge ? <span className="absolute -right-1.5 -top-1 size-2.5 rounded-full bg-accent ring-2 ring-shell" /> : null}
      </span>
      <span className="max-w-full truncate">{item.short ?? item.label}</span>
      {item.badge ? <span className="sr-only">, {item.badge} waiting</span> : null}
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
        pending ? "animate-pulse opacity-100" : "opacity-0",
      )}
    />
  );
}
