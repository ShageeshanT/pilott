"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, Megaphone, MoreHorizontal, ShieldPlus, Trash2, UserCircle2, UserMinus, Users, UsersRound } from "lucide-react";
import { deleteUserAccount } from "@/actions/owner";
import { removeFromBranch } from "@/actions/roles";
import type { DirectoryPerson } from "@/data/people-directory";
import type { ActionState } from "@/lib/action-state";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/page-header";
import { safely } from "@/lib/safely";
import { cn, pluralize } from "@/lib/utils";
import { STANDING_COLORS, STANDING_LABELS, standingHint } from "@/lib/year";
import { AppointDialog, type AppointMode, type ChapterOption } from "./appoint-dialog";
import { ListFilters } from "./list-filters";
import { AddToTeamDialog, type TeamOption } from "./people/add-to-team-dialog";
import { AnnounceDialog } from "./people/announce-dialog";

/** How many rows are drawn at first, and with each press of "Show more". */
const STEP = 60;

type Filters = React.ComponentProps<typeof ListFilters>;
type Picked = { id: string; name: string };

export function PeopleDirectory({
  branchId,
  base,
  people,
  everyoneCount,
  filters,
  filtered,
  exportHref,
  teams,
  chapters,
  yearLabel,
  hoursGoal,
  eventLimit,
  canManage,
  isOwner,
  meId,
}: {
  branchId: string;
  base: string;
  /** The people the filters find. */
  people: DirectoryPerson[];
  /** Everyone in the branch except the person looking. */
  everyoneCount: number;
  filters: Filters;
  filtered: boolean;
  exportHref: string;
  teams: TeamOption[];
  chapters: ChapterOption[];
  yearLabel: string;
  hoursGoal: number;
  /** 0 means there is no limit. */
  eventLimit: number;
  /** SB ExCom: announce, export, appoint, add to teams, remove from the branch. */
  canManage: boolean;
  /** The Student Branch account: can also delete accounts outright. */
  isOwner: boolean;
  meId: string;
}) {
  const router = useRouter();
  // Kept while the search changes, so several people can be found and ticked one after another.
  const [picked, setPicked] = React.useState<Map<string, string>>(new Map());
  const [teamFor, setTeamFor] = React.useState<Picked[] | null>(null);
  const [announcing, setAnnouncing] = React.useState(false);
  const [appoint, setAppoint] = React.useState<{ mode: AppointMode; person: DirectoryPerson } | null>(null);
  const [limit, setLimit] = React.useState(STEP);
  const [cleared, setCleared] = React.useState(0);
  // The filters that were in use when "Clear filters" was pressed, until the page without them arrives.
  const [leaving, setLeaving] = React.useState<Filters | null>(null);
  if (leaving && leaving !== filters) setLeaving(null);
  const [pending, start] = React.useTransition();

  const shown = people.slice(0, limit);
  const tickable = people.filter((p) => !p.isBranchAccount);
  const allTicked = tickable.length > 0 && tickable.every((p) => picked.has(p.id));
  const selected: Picked[] = [...picked].map(([id, name]) => ({ id, name }));

  const tick = (list: DirectoryPerson[], on: boolean) =>
    setPicked((prev) => {
      const next = new Map(prev);
      for (const p of list) {
        if (on) next.set(p.id, p.name);
        else next.delete(p.id);
      }
      return next;
    });

  const run = (question: string, person: DirectoryPerson, action: (fd: FormData) => Promise<ActionState>) => {
    if (!window.confirm(question)) return;
    start(async () => {
      const fd = new FormData();
      fd.set("branchId", branchId);
      fd.set("userId", person.id);
      const res = await safely(() => action(fd));
      if (!res?.ok) return void toast.error(res?.error ?? "That did not work. Try again.");
      toast.success(res.message);
      tick([person], false);
    });
  };

  const clearFilters = () => {
    // The boxes keep their own text, so they start over along with the address.
    setCleared((n) => n + 1);
    setLeaving(filters);
    router.replace(`${base}/members`, { scroll: false });
  };
  const boxes: Filters = leaving === filters ? { ...filters, q: "", selects: filters.selects?.map((s) => ({ ...s, value: "" })) } : filters;

  return (
    <div>
      {/* On a phone the three choices share two rows instead of taking one each. */}
      <ListFilters key={cleared} {...boxes} className="max-sm:grid max-sm:grid-cols-2 max-sm:[&>div:first-child]:col-span-2 max-sm:[&>div:last-child]:col-span-2 max-sm:[&_select]:pl-3 max-sm:[&_select]:pr-8" />

      <Card className="@container">
        <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-t-[inherit] border-b border-line py-2 pl-3 pr-3 sm:pl-4", canManage && "sticky top-0 z-10 bg-surface")}>
          {canManage ? (
            <label
              className="flex min-h-10 cursor-pointer select-none items-center gap-3 rounded-xl px-1.5 text-[13px] font-medium"
              ref={(el) => {
                // The dash for "some of them" can only be set from script.
                const box = el?.querySelector("input");
                if (box) box.indeterminate = picked.size > 0 && !allTicked;
              }}
            >
              <Checkbox checked={allTicked} disabled={!tickable.length} onChange={(e) => (e.target.checked ? tick(tickable, true) : setPicked(new Map()))} aria-label={allTicked ? "Untick everyone" : `Tick all ${tickable.length}`} />
              {picked.size ? `${picked.size} selected` : pluralize(people.length, "person", "people")}
            </label>
          ) : (
            <p className="flex min-h-10 items-center px-1.5 text-[13px] font-medium">{pluralize(people.length, "person", "people")}</p>
          )}
          {picked.size ? (
            <Button variant="ghost" size="sm" onClick={() => setPicked(new Map())}>
              Untick all
            </Button>
          ) : null}
          {filtered ? (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : null}
          {canManage ? (
            <div className="ml-auto flex items-center gap-1.5 max-sm:w-full max-sm:*:flex-1">
              {picked.size ? (
                <Button variant="outline" size="sm" onClick={() => setTeamFor(selected)}>
                  <UsersRound /> Add to a team
                </Button>
              ) : (
                // A plain link: the browser downloads the file and stays on this page.
                <a href={exportHref} download className={buttonVariants({ variant: "outline", size: "sm" })}>
                  <Download /> Export CSV
                </a>
              )}
              <Button variant="secondary" size="sm" onClick={() => setAnnouncing(true)}>
                <Megaphone /> Announce
              </Button>
            </div>
          ) : null}
        </div>

        {people.length ? (
          <>
            <div aria-hidden className={cn("hidden border-b border-line px-4 @2xl:flex @2xl:items-center @2xl:gap-3", canManage && "pl-[3.75rem]")}>
              <div className={cn("table-head h-9 flex-1 items-center", COLUMNS)}>
                <span>Name</span>
                <span>Role</span>
                <span title={`Verified hours in ${yearLabel}`}>Hours {yearLabel}</span>
                <span>Standing</span>
                <span title="Events they are on right now">Events now</span>
              </div>
              <span className="w-7" />
            </div>
            <ul className="divide-y divide-line">
              {shown.map((p) => (
                <li key={p.id} className={cn("flex items-start gap-1.5 px-3 py-2.5 transition-colors @2xl:items-center @2xl:gap-3 @2xl:px-4 @2xl:py-1.5", picked.has(p.id) ? "bg-primary-soft/50" : "hover:bg-raised/60")}>
                  {canManage ? (
                    p.isBranchAccount ? (
                      <span className="w-10 shrink-0 @2xl:w-8" />
                    ) : (
                      <label className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:bg-raised @2xl:w-8">
                        <Checkbox checked={picked.has(p.id)} onChange={(e) => tick([p], e.target.checked)} aria-label={`Select ${p.name}`} />
                      </label>
                    )
                  ) : null}
                  <PersonCells person={p} isMe={p.id === meId} yearLabel={yearLabel} hoursGoal={hoursGoal} eventLimit={eventLimit} />
                  {canManage && !p.isBranchAccount ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-xs" className="shrink-0" aria-label={`Actions for ${p.name}`}>
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={profileHref(p)}>
                            <UserCircle2 /> View profile
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => setTeamFor([{ id: p.id, name: p.name }])}>
                          <UsersRound /> Add to a team
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setAppoint({ mode: "chapter", person: p })} disabled={!chapters.length}>
                          <ShieldPlus /> Appoint to a chapter ExCom
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setAppoint({ mode: "branch", person: p })}>
                          <ShieldPlus /> Appoint to the SB ExCom
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          danger
                          disabled={p.id === meId || pending}
                          onSelect={() => run(`Remove ${p.name} from the branch? All their seats and team memberships here are dropped. Their account stays.`, p, removeFromBranch)}
                        >
                          <UserMinus /> Remove from branch
                        </DropdownMenuItem>
                        {isOwner ? (
                          <DropdownMenuItem
                            danger
                            disabled={p.id === meId || pending}
                            onSelect={() => run(`Delete ${p.name}'s account for good? They will be signed out everywhere and their seats removed. Events and tasks stay, unassigned.`, p, deleteUserAccount)}
                          >
                            <Trash2 /> Delete account
                          </DropdownMenuItem>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <span className="hidden w-7 shrink-0 @2xl:block" />
                  )}
                </li>
              ))}
            </ul>
            {people.length > shown.length ? (
              <div className="flex flex-wrap items-center justify-center gap-3 border-t border-line px-4 py-3 text-[12.5px] text-ink-muted">
                Showing {shown.length} of {people.length}
                <Button variant="outline" size="sm" onClick={() => setLimit((n) => n + STEP)}>
                  Show more
                </Button>
              </div>
            ) : null}
          </>
        ) : (
          <EmptyState icon={<Users />} title={filtered ? "Nobody matches" : "No people yet"} description={filtered ? "Try another name, or clear the filters." : "People appear here once they sign up and pick this branch."} />
        )}
      </Card>

      {teamFor ? <AddToTeamDialog people={teamFor} teams={teams} onClose={() => setTeamFor(null)} onAdded={() => setPicked(new Map())} /> : null}
      {announcing ? <AnnounceDialog branchId={branchId} selected={selected} everyoneCount={everyoneCount} meId={meId} onClose={() => setAnnouncing(false)} onSent={() => setPicked(new Map())} /> : null}
      {appoint ? (
        <AppointDialog
          mode={appoint.mode}
          branchId={branchId}
          chapters={chapters}
          people={[{ id: appoint.person.id, firstName: appoint.person.name, lastName: "", handle: appoint.person.handle }]}
          presetUserId={appoint.person.id}
          open
          onOpenChange={(open) => !open && setAppoint(null)}
        />
      ) : null}
    </div>
  );
}

const profileHref = (p: DirectoryPerson) => `/u/${p.handle ?? p.id}`;

/** The same five columns for the headings and every row. Below that width a row stacks instead. */
const COLUMNS = "@2xl:grid @2xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_7rem_6.5rem_6rem] @2xl:gap-3";

function PersonCells({ person: p, isMe, yearLabel, hoursGoal, eventLimit }: { person: DirectoryPerson; isMe: boolean; yearLabel: string; hoursGoal: number; eventLimit: number }) {
  return (
    <div className={cn("min-w-0 flex-1 @2xl:items-center", COLUMNS)}>
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar user={p.avatar} size="md" />
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1.5">
            <Link href={profileHref(p)} title={p.name} className="inline-flex min-w-0 min-h-7 items-center text-[14px] font-semibold transition-colors hover:text-primary-text touch:min-h-10">
              <span className="truncate">{p.name}</span>
            </Link>
            {isMe ? (
              <Badge color="sky" size="xs" className="shrink-0">
                You
              </Badge>
            ) : null}
          </div>
          <p className="truncate text-[12px] text-ink-muted touch:-mt-1.5">
            {p.contact}
            {p.membership ? ` · ${p.membership}` : ""}
          </p>
        </div>
      </div>

      <p className="mt-1.5 flex min-w-0 gap-1 text-[12.5px] text-ink-secondary @2xl:mt-0" title={p.seats.join("\n") || undefined}>
        <span className="truncate">{p.isBranchAccount ? "Student Branch account" : (p.seats[0] ?? "Volunteer")}</span>
        {p.seats.length > 1 ? <span className="shrink-0 text-ink-muted">+{p.seats.length - 1} more</span> : null}
      </p>

      {p.isBranchAccount ? null : (
        // Stacked on a phone, a nought says nothing the badge has not said, so it is left out there.
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] @2xl:contents">
          <span className={cn("tabular-nums @2xl:text-[13.5px]", p.hours ? "font-semibold" : "text-ink-muted @max-2xl:hidden")}>
            {p.hours}
            <span className="font-normal text-ink-muted @2xl:sr-only">
              {" "}
              {p.hours === 1 ? "hour" : "hours"} in {yearLabel}
            </span>
          </span>
          <span>
            <Badge color={STANDING_COLORS[p.standing]} size="xs" title={standingHint(p.standing, hoursGoal)}>
              {STANDING_LABELS[p.standing]}
            </Badge>
          </span>
          <span title={p.activeEvents.join("\n") || undefined} className={cn("tabular-nums", p.atLimit ? "font-semibold text-warning-dark" : p.activeEvents.length ? "text-ink-secondary" : "text-ink-muted @max-2xl:hidden")}>
            {p.activeEvents.length}
            {eventLimit > 0 ? ` of ${eventLimit}` : ""}
            <span className="font-normal @2xl:sr-only"> {eventLimit > 0 || p.activeEvents.length !== 1 ? "events" : "event"} now</span>
            {p.atLimit ? <span className="sr-only">, at the limit</span> : null}
          </span>
        </div>
      )}
    </div>
  );
}
