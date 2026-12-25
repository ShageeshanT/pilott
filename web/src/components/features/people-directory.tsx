"use client";

import * as React from "react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { CheckSquare, MoreHorizontal, Search, ShieldPlus, Square, Trash2, UserMinus, UsersRound, UserCircle2, X } from "lucide-react";
import { deleteUserAccount } from "@/actions/owner";
import { addToTeam, removeFromBranch } from "@/actions/roles";
import type { PersonRow } from "@/data/people";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { describeRole, MEMBERSHIP_STATUS_COLORS, MEMBERSHIP_STATUS_LABELS, ROLE_COLORS, ROLE_LABELS } from "@/lib/constants";
import { cn, fullName } from "@/lib/utils";
import { AppointDialog, type AppointMode, type ChapterOption, type PersonOption } from "./appoint-dialog";

type TeamOption = { id: string; name: string; kind: "standing" | "event" };
type Filter = "all" | "verified" | "excom" | "unverified";

export function PeopleDirectory({
  branchId,
  people,
  teams,
  chapters,
  canManage,
  isOwner,
  meId,
}: {
  branchId: string;
  people: PersonRow[];
  teams: TeamOption[];
  chapters: ChapterOption[];
  /** SB ExCom: appoint, add to teams, remove from the branch. */
  canManage: boolean;
  /** The Student Branch account: can also delete accounts outright. */
  isOwner: boolean;
  meId: string;
}) {
  const [q, setQ] = React.useState("");
  const [filter, setFilter] = React.useState<Filter>("all");
  const [selectMode, setSelectMode] = React.useState(false);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [teamOpen, setTeamOpen] = React.useState(false);
  const [appoint, setAppoint] = React.useState<{ mode: AppointMode; userId: string } | null>(null);
  const [pending, start] = useTransition();

  const filtered = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    return people.filter((p) => {
      if (filter === "verified" && !p.user.verifiedAt) return false;
      if (filter === "unverified" && p.user.verifiedAt) return false;
      if (filter === "excom" && !p.roles.some((r) => r.role === "excom" && r.scopeType !== "event")) return false;
      if (!s) return true;
      return `${p.user.firstName} ${p.user.lastName} ${p.user.email} ${p.user.handle ?? ""} ${p.user.headline ?? ""} ${p.user.degreeProgram ?? ""} ${p.user.ieeeMemberNumber ?? ""}`.toLowerCase().includes(s);
    });
  }, [people, q, filter]);

  const peopleOptions: PersonOption[] = people.map((p) => ({
    id: p.user.id,
    firstName: p.user.firstName,
    lastName: p.user.lastName,
    email: p.user.email,
    canChair: p.roles.some((r) => r.role === "owner" || (r.role === "excom" && (r.scopeType === "branch" || r.scopeType === "chapter"))),
  }));

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function run(fd: FormData, action: (fd: FormData) => Promise<{ ok: boolean; message?: string; error?: string } | null>) {
    start(async () => {
      const res = await action(fd);
      if (res?.ok) toast.success(res.message);
      else toast.error(res?.error ?? "Failed");
    });
  }
  function remove(p: PersonRow) {
    if (!window.confirm(`Remove ${fullName(p.user)} from the branch? All their seats and team memberships here are dropped. Their account stays.`)) return;
    const fd = new FormData();
    fd.set("branchId", branchId);
    fd.set("userId", p.user.id);
    run(fd, removeFromBranch);
  }
  function destroy(p: PersonRow) {
    if (!window.confirm(`Delete ${fullName(p.user)}'s account for good? They will be signed out everywhere and their seats removed. Events and tasks stay, unassigned.`)) return;
    const fd = new FormData();
    fd.set("userId", p.user.id);
    run(fd, deleteUserAccount);
  }

  const FILTERS: { key: Filter; label: string }[] = [
    { key: "all", label: "Everyone" },
    { key: "verified", label: "Verified" },
    { key: "excom", label: "ExCom" },
    { key: "unverified", label: "Not verified" },
  ];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2 animate-fade-up">
        <div className="relative min-w-0 w-full basis-full sm:min-w-60 sm:flex-1 sm:basis-auto">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, handle, programme or member number" className="rounded-full bg-surface pl-11" />
        </div>
        <div className="scrollbar-thin inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-surface p-1">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" onClick={() => setFilter(f.key)} className={cn("h-8 rounded-full px-3.5 text-[13px] font-medium transition-colors duration-200", filter === f.key ? "bg-line-strong text-ink" : "text-ink-secondary hover:bg-hover hover:text-ink")}>
              {f.label}
            </button>
          ))}
        </div>
        {canManage ? (
          <Button
            variant={selectMode ? "secondary" : "outline"}
            size="sm"
            onClick={() => {
              setSelectMode((m) => !m);
              setSelected(new Set());
            }}
          >
            {selectMode ? <X /> : <CheckSquare />} {selectMode ? "Done" : "Select"}
          </Button>
        ) : null}
      </div>

      {canManage && selectMode && selected.size > 0 ? (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-[var(--radius-card)] bg-primary-soft px-4 py-2.5 text-sm text-primary-text animate-pop">
          <span className="font-semibold">{selected.size} selected</span>
          <Button size="sm" onClick={() => setTeamOpen(true)}>
            <UsersRound /> Add to a team
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      ) : null}

      {filtered.length ? (
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p, i) => {
            // Committee seats first (SB, chapter, then events), then teams; the card shows the top two.
            const seats = p.roles.filter((r) => r.role === "excom").sort((a, b) => order(a.scopeType) - order(b.scopeType));
            const teamRoles = p.roles.filter((r) => r.scopeType === "team");
            const isSelected = selected.has(p.user.id);
            const isSb = p.headline === "owner";
            const line = p.user.headline ?? [p.user.degreeProgram, p.user.graduationYear ? `Class of ${p.user.graduationYear}` : null].filter(Boolean).join(" · ");
            return (
              <div
                key={p.user.id}
                className={cn(
                  "group relative flex gap-3 card bg-surface p-4 transition-[box-shadow,background-color] duration-200 animate-fade-up",
                  `stagger-${Math.min(i, 8)}`,
                  isSelected ? "bg-primary-soft ring-2 ring-primary/60" : "hover:bg-raised",
                )}
              >
                {selectMode ? (
                  <button type="button" onClick={() => toggle(p.user.id)} className="absolute left-3 top-3 z-[1] text-primary-text" aria-label={isSelected ? "Deselect" : "Select"}>
                    {isSelected ? <CheckSquare className="size-5" /> : <Square className="size-5 text-line-strong" />}
                  </button>
                ) : null}
                <Link href={`/u/${p.user.handle ?? p.user.id}`} className={cn("shrink-0", selectMode && "ml-6")}>
                  <Avatar user={p.user} size="md" />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <Link href={`/u/${p.user.handle ?? p.user.id}`} className="block truncate font-display text-[16.5px] leading-tight transition-colors hover:text-primary-text">
                        {fullName(p.user)}
                      </Link>
                      <div className="mt-0.5 truncate text-[12px] text-ink-muted">{p.user.handle ? `@${p.user.handle}` : p.user.email}</div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-xs" className="-mr-1 -mt-1 shrink-0 opacity-60 group-hover:opacity-100" aria-label="Actions">
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuItem asChild>
                          <Link href={`/u/${p.user.handle ?? p.user.id}`}>
                            <UserCircle2 /> View profile
                          </Link>
                        </DropdownMenuItem>
                        {canManage && !isSb ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={() => {
                                setSelected(new Set([p.user.id]));
                                setTeamOpen(true);
                              }}
                            >
                              <UsersRound /> Add to a team
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setAppoint({ mode: "chapter", userId: p.user.id })} disabled={!chapters.length}>
                              <ShieldPlus /> Appoint to a chapter ExCom
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setAppoint({ mode: "branch", userId: p.user.id })}>
                              <ShieldPlus /> Appoint to the SB ExCom
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem danger disabled={p.user.id === meId || pending} onSelect={() => remove(p)}>
                              <UserMinus /> Remove from branch
                            </DropdownMenuItem>
                            {isOwner ? (
                              <DropdownMenuItem danger disabled={p.user.id === meId || pending} onSelect={() => destroy(p)}>
                                <Trash2 /> Delete account
                              </DropdownMenuItem>
                            ) : null}
                          </>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  {line ? <p className="mt-1 line-clamp-1 text-[12px] text-ink-secondary">{line}</p> : null}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {p.user.id === meId ? (
                      <Badge color="sky" size="xs">
                        You
                      </Badge>
                    ) : null}
                    {p.headline !== "volunteer" ? (
                      <Badge color={ROLE_COLORS[p.headline]} size="xs">
                        {ROLE_LABELS[p.headline]}
                      </Badge>
                    ) : null}
                    {seats.slice(0, 2).map((r) => (
                      <Badge key={r.id} size="xs" outline title={r.scopeName ?? undefined}>
                        {describeRole(r)}
                      </Badge>
                    ))}
                    {p.user.memberStatus === "active" || p.user.memberStatus === "arrears" ? (
                      <Badge size="xs" color={MEMBERSHIP_STATUS_COLORS[p.user.memberStatus]}>
                        {MEMBERSHIP_STATUS_LABELS[p.user.memberStatus]}
                      </Badge>
                    ) : null}
                    {!p.user.verifiedAt && !isSb ? (
                      <Badge size="xs" color="zinc">
                        {p.user.ieeeMemberNumber ? "Unverified" : "Not on roster"}
                      </Badge>
                    ) : null}
                    {teamRoles.length ? (
                      <span className="self-center text-[12px] text-ink-muted">
                        {teamRoles.length} team{teamRoles.length === 1 ? "" : "s"}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState title={q ? "No one matches" : "No people yet"} description={q ? "Try another search." : "People appear here once they sign up and pick this branch."} />
      )}

      {canManage ? (
        <>
          <Dialog open={teamOpen} onOpenChange={setTeamOpen}>
            <DialogContent title={`Add ${selected.size} ${selected.size === 1 ? "person" : "people"} to a team`} description="Team members can add and move tasks. Leads can also manage the team.">
              <ActionForm
                action={addToTeam}
                className="space-y-4"
                onSuccess={() => {
                  setTeamOpen(false);
                  setSelected(new Set());
                }}
              >
                {[...selected].map((id) => (
                  <input key={id} type="hidden" name="userId" value={id} />
                ))}
                <FormError />
                <Field name="teamId" label="Team">
                  <Select required defaultValue="">
                    <option value="" disabled>
                      Choose a team
                    </option>
                    {teams.filter((t) => t.kind === "standing").length ? (
                      <optgroup label="Standing teams">
                        {teams
                          .filter((t) => t.kind === "standing")
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                      </optgroup>
                    ) : null}
                    {teams.filter((t) => t.kind === "event").length ? (
                      <optgroup label="Event teams">
                        {teams
                          .filter((t) => t.kind === "event")
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                      </optgroup>
                    ) : null}
                  </Select>
                </Field>
                <Field name="role" label="Role in team">
                  <Select defaultValue="member">
                    <option value="member">Team member</option>
                    <option value="lead">Team lead</option>
                  </Select>
                </Field>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setTeamOpen(false)}>
                    Cancel
                  </Button>
                  <SubmitButton pendingText="Adding…">Add to team</SubmitButton>
                </DialogFooter>
              </ActionForm>
            </DialogContent>
          </Dialog>
          {appoint ? (
            <AppointDialog
              mode={appoint.mode}
              branchId={branchId}
              chapters={chapters}
              people={peopleOptions}
              presetUserId={appoint.userId}
              open
              onOpenChange={(o) => {
                if (!o) setAppoint(null);
              }}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function order(scope: string) {
  return scope === "branch" ? 0 : scope === "chapter" ? 1 : scope === "event" ? 2 : 3;
}
