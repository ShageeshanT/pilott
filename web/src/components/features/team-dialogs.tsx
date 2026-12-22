"use client";

import * as React from "react";
import { Plus, UserPlus } from "lucide-react";
import { addToTeam } from "@/actions/roles";
import { createTeam, updateTeam } from "@/actions/teams";
import type { Team } from "@/db/schema";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { AsOpened } from "@/components/ui/as-opened";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogOpener, type Opener } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { CHIP_COLORS, EVENT_TEAM_SUGGESTIONS } from "@/lib/constants";
import { chipClass } from "@/components/ui/badge";
import { teamValues } from "@/lib/form-values";
import { cn, fullName } from "@/lib/utils";

type Person = { id: string; firstName: string; lastName: string; handle?: string | null; avatarUrl?: string | null };

/**
 * Create or edit a team. Standing teams (Finance, Program, …) belong to the branch or a chapter;
 * pass `eventId` for a team under an event (Publicity, Logistics, …), which offers quick-pick names.
 */
export function TeamDialog({
  branchId,
  branchSlug,
  chapters,
  people,
  team,
  lockedChapterId,
  eventId,
  trigger,
}: {
  branchId: string;
  branchSlug: string;
  chapters: { id: string; name: string }[];
  people: Person[];
  team?: Team;
  lockedChapterId?: string;
  eventId?: string;
  trigger?: Opener;
}) {
  const [open, setOpen] = React.useState(false);
  const [color, setColor] = React.useState(team?.color ?? "sky");
  const [name, setName] = React.useState(team?.name ?? "");
  const forEvent = !!eventId || team?.kind === "event";
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) return;
        // From the team as it is now: this page may have been open while someone else renamed it.
        setName(team?.name ?? "");
        setColor(team?.color ?? "sky");
      }}
    >
      <DialogOpener {...(trigger ?? { variant: "gradient", label: <><Plus /> New team</> })} />
      <DialogContent
        title={team ? "Edit team" : forEvent ? "Add a team to the event" : "Create a team"}
        description={team ? undefined : forEvent ? "A lead and a few members who own one part of the event." : "Standing teams like Finance, Program or Publicity that run all year."}
      >
        <ActionForm key={String(open)} action={team ? updateTeam : createTeam} className="space-y-4" onSuccess={() => setOpen(false)} silent={!team && !forEvent}>
          <input type="hidden" name="branchId" value={branchId} />
          <input type="hidden" name="branchSlug" value={branchSlug} />
          {team ? <input type="hidden" name="teamId" value={team.id} /> : null}
          {team ? <AsOpened values={teamValues(team)} /> : null}
          {eventId ? <input type="hidden" name="eventId" value={eventId} /> : null}
          {lockedChapterId ? <input type="hidden" name="chapterId" value={lockedChapterId} /> : null}
          <FormError />
          <Field name="name" label="Team name">
            <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder={forEvent ? "Publicity" : "Finance Team"} autoFocus />
          </Field>
          {!team && forEvent ? (
            <div className="-mt-2 flex flex-wrap gap-1.5">
              {EVENT_TEAM_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setName(s)}
                  className={cn("h-8 touch:h-10 rounded-full px-3.5 text-[13px] font-medium transition-colors duration-200", name === s ? "bg-primary-bg text-primary-text" : "bg-raised text-ink-secondary hover:bg-line-strong hover:text-ink")}
                >
                  {s}
                </button>
              ))}
            </div>
          ) : null}
          {team ? (
            <Field name="description" label="What this team does" optional>
              <Textarea defaultValue={team.description ?? ""} rows={2} />
            </Field>
          ) : (
            <details>
              <summary className="cursor-pointer select-none text-[12px] font-medium text-ink-muted">Description</summary>
              <Field name="description" label="What this team does" optional className="mt-3">
                <Textarea rows={2} />
              </Field>
            </details>
          )}
          {!team && !lockedChapterId && !forEvent && chapters.length ? (
            <Field name="chapterId" label="Chapter" optional hint="The chapter's ExCom can manage teams under their chapter.">
              <Select defaultValue="">
                <option value="">Branch-level team</option>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          {!team ? (
            <Field name="leadUserId" label="Team lead" optional>
              <Select defaultValue="">
                <option value="">Decide later</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fullName(p)}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          {team ? (
            <div>
              <span className="mb-1.5 block text-[12px] font-medium text-ink-secondary">Colour</span>
              <input type="hidden" name="color" value={color} />
              <div className="flex flex-wrap gap-1.5">
                {CHIP_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-label={c}
                    aria-pressed={color === c}
                    className={cn("size-7 touch:size-10 rounded-[var(--radius-control)] transition-transform duration-200", chipClass(c), color === c ? "scale-110 ring-2 ring-ink ring-offset-2 ring-offset-surface" : "hover:scale-105")}
                  />
                ))}
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Saving…">{team ? "Save" : forEvent ? "Add team" : "Create team"}</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

export function AddMembersDialog({ teamId, people, existingIds, trigger }: { teamId: string; people: Person[]; existingIds: string[]; trigger?: Opener }) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const existing = new Set(existingIds);
  const candidates = people.filter((p) => !existing.has(p.id) && `${p.firstName} ${p.lastName} ${p.handle ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogOpener {...(trigger ?? { variant: "secondary", size: "sm", label: <><UserPlus /> Add people</> })} />
      <DialogContent title="Add people to the team" description="Tick everyone who should join. They must already be in the branch.">
        <ActionForm key={String(open)} action={addToTeam} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="teamId" value={teamId} />
          <FormError />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people" />
          <div className="scrollbar-thin max-h-72 space-y-1 overflow-y-auto rounded-2xl bg-canvas/60 p-1.5">
            {candidates.length ? (
              candidates.map((p) => (
                <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-[var(--radius-control)] px-2.5 py-2 transition-colors hover:bg-hover has-[:checked]:bg-primary-bg">
                  <Checkbox name="userId" value={p.id} />
                  <Avatar user={p} size="xs" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{fullName(p)}</span>
                    {p.handle ? <span className="block truncate text-xs text-ink-muted">@{p.handle}</span> : null}
                  </span>
                </label>
              ))
            ) : (
              <p className="px-2 py-6 text-center text-sm text-ink-muted">Everyone in the branch is already on this team.</p>
            )}
          </div>
          <Field name="role" label="Add as">
            <Select defaultValue="member">
              <option value="member">Team member</option>
              <option value="lead">Team lead</option>
            </Select>
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Adding…">Add selected</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
