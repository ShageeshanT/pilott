"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  CalendarDays,
  ChevronsUpDown,
  Database,
  Home,
  KanbanSquare,
  Layers,
  LogOut,
  Menu,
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
import { LogoLockup, LogoMark } from "@/components/ui/logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
export type ShellBranch = { slug: string; name: string; university: string | null };
export type ShellContext = { eyebrow: string; title: string; href: string; initials?: string };

export function AppShell({
  user,
  nav,
  context,
  branches,
  currentSlug,
  signOutAction,
  children,
  wide,
}: {
  user: ShellUser;
  nav: NavGroup[];
  context: ShellContext;
  branches: ShellBranch[];
  currentSlug?: string;
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  // Close the mobile drawer when navigation changes the path (derived-state pattern, no effect).
  const [seenPath, setSeenPath] = React.useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOpen(false);
  }

  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 pb-2 pt-4">
        <LogoLockup href="/" />
        <button type="button" className="ml-auto rounded-lg p-1.5 text-ink-muted hover:bg-hover lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X className="size-4" />
        </button>
      </div>

      <div className="px-2.5 pt-1">
        <ContextSwitcher context={context} branches={branches} currentSlug={currentSlug} isOwner={user.isOwner} />
      </div>

      <nav className="scrollbar-thin mt-3 flex-1 space-y-4 overflow-y-auto px-2.5 pb-3" aria-label="Main">
        {nav.map((group, gi) => (
          <div key={group.label ?? gi}>
            {group.label ? <div className="mb-1 px-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">{group.label}</div> : null}
            <div className="space-y-px">
              {group.items.map((item) => {
                const Icon = ICONS[item.icon] ?? Home;
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-all duration-200",
                      active ? "bg-primary-bg text-primary-text" : "text-ink-secondary hover:bg-hover hover:text-ink",
                    )}
                  >
                    <Icon className={cn("size-4", active ? "text-primary" : "text-ink-muted group-hover:text-ink")} />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.badge ? <span className={cn("rounded-full px-1.5 py-px text-[10.5px] font-bold", active ? "bg-primary text-white" : "bg-accent-bg text-accent-text")}>{item.badge}</span> : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-2.5">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-hover">
            <Avatar user={user} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-semibold">{fullName(user)}</span>
              <span className="block truncate text-[11px] text-ink-muted">{user.handle ? `@${user.handle}` : user.email}</span>
            </span>
            <ChevronsUpDown className="size-3.5 text-ink-muted" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuLabel>Account</DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link href="/profile">
                <Settings /> Edit profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/u/${user.handle ?? user.id}`}>
                <UserCircle2 /> View my profile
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
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-[224px] shrink-0 border-r border-line bg-surface lg:block">{sidebar}</aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/35 backdrop-blur-[2px] animate-fade-in" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[260px] bg-surface shadow-[var(--shadow-pop)] animate-fade-up">{sidebar}</aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-12 items-center gap-2.5 border-b border-line bg-surface/85 px-3 backdrop-blur lg:hidden">
          <button type="button" className="rounded-lg p-1.5 hover:bg-hover" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <LogoMark size="xs" />
          <span className="truncate text-[13px] font-semibold">{context.title}</span>
          <Link href={`/u/${user.handle ?? user.id}`} className="ml-auto">
            <Avatar user={user} size="sm" />
          </Link>
        </header>
        <main className={cn("mx-auto w-full flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6", wide ? "max-w-[1360px]" : "max-w-5xl")}>{children}</main>
      </div>
    </div>
  );
}

function ContextSwitcher({
  context,
  branches,
  currentSlug,
  isOwner,
}: {
  context: ShellContext;
  branches: ShellBranch[];
  currentSlug?: string;
  isOwner: boolean;
}) {
  const hasChoices = branches.length > 1 || isOwner;
  const initials = context.initials ?? context.title.slice(0, 2).toUpperCase();
  const trigger = (
    <div className="flex w-full items-center gap-2.5 rounded-xl border border-line bg-canvas px-2.5 py-2 text-left transition-colors">
      <span className={cn("brand-gradient-cool flex size-8 shrink-0 items-center justify-center rounded-lg font-display font-bold text-white", initials.length > 2 ? "text-[8.5px] tracking-tight" : "text-[11px]")}>{initials}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink-muted">{context.eyebrow}</span>
        <span className="block truncate text-[12.5px] font-semibold">{context.title}</span>
      </span>
      {hasChoices ? <ChevronsUpDown className="size-3.5 shrink-0 text-ink-muted" /> : null}
    </div>
  );
  if (!hasChoices) return <Link href={context.href}>{trigger}</Link>;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="w-full hover:[&>div]:bg-hover">{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Student branch</DropdownMenuLabel>
        {branches.map((b) => (
          <DropdownMenuItem key={b.slug} asChild>
            <Link href={`/b/${b.slug}`} className={cn(b.slug === currentSlug && "bg-primary-soft text-primary-text")}>
              <Building2 />
              <span className="truncate">{b.name}</span>
            </Link>
          </DropdownMenuItem>
        ))}
        {branches.length === 0 ? <DropdownMenuItem disabled>No branches yet</DropdownMenuItem> : null}
        {isOwner ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Platform</DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link href="/owner">
                <ShieldCheck /> Admin console
              </Link>
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
