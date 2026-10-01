"use client";

import * as React from "react";
import { UserPlus } from "lucide-react";
import { assignBranchOfficer, assignChapterOfficer, assignEventOfficer } from "@/actions/roles";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { BRANCH_POSITIONS, CHAPTER_POSITIONS, EVENT_POSITIONS } from "@/lib/constants";
import { fullName } from "@/lib/utils";

export type PersonOption = { id: string; firstName: string; lastName: string; email: string };
export type ChapterOption = { id: string; name: string };
export type AppointMode = "branch" | "chapter" | "event";

const COPY: Record<AppointMode, { title: string; description: string; positions: readonly string[]; action: typeof assignBranchOfficer }> = {
  branch: {
    title: "Appoint to the SB ExCom",
    description: "A seat on the Student Branch executive committee. ExCom members can manage the whole branch.",
    positions: BRANCH_POSITIONS,
    action: assignBranchOfficer,
  },
  chapter: {
    title: "Appoint to the chapter ExCom",
    description: "A seat on the chapter's executive committee: its events, teams and committee.",
    positions: CHAPTER_POSITIONS,
    action: assignChapterOfficer,
  },
  event: {
    title: "Appoint to the organizing committee",
    description: "Chair, Vice Chair and the other seats that run this event. Team leads and members are added on the event's teams.",
    positions: EVENT_POSITIONS,
    action: assignEventOfficer,
  },
};

/**
 * Appoint someone to a committee: the SB ExCom, a chapter ExCom, or an event's organizing committee.
 * Controlled or uncontrolled: pass `open`/`onOpenChange` to drive it from a menu.
 */
export function AppointDialog({
  mode,
  branchId,
  chapterId,
  eventId,
  chapters = [],
  people,
  presetUserId,
  defaultPosition,
  trigger,
  open,
  onOpenChange,
}: {
  mode: AppointMode;
  branchId: string;
  chapterId?: string;
  eventId?: string;
  chapters?: ChapterOption[];
  people: PersonOption[];
  presetUserId?: string;
  defaultPosition?: string;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [innerOpen, setInnerOpen] = React.useState(false);
  const isOpen = open ?? innerOpen;
  const setOpen = onOpenChange ?? setInnerOpen;
  const copy = COPY[mode];
  const preset = presetUserId ? people.find((p) => p.id === presetUserId) : undefined;
  const needsChapterPick = mode === "chapter" && !chapterId;
  const hasTerm = mode !== "event";

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent title={copy.title} description={copy.description}>
        <ActionForm action={copy.action} className="space-y-4" onSuccess={() => setOpen(false)} key={String(isOpen)}>
          <input type="hidden" name="branchId" value={branchId} />
          {chapterId ? <input type="hidden" name="chapterId" value={chapterId} /> : null}
          {eventId ? <input type="hidden" name="eventId" value={eventId} /> : null}
          <FormError />
          {needsChapterPick ? (
            <Field name="chapterId" label="Chapter">
              <Select required defaultValue="">
                <option value="" disabled>
                  Choose a chapter
                </option>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          <Field name="userId" label="Person">
            {preset ? (
              <div>
                <input type="hidden" name="userId" value={preset.id} />
                <Input name="" value={`${fullName(preset)} · ${preset.email}`} readOnly />
              </div>
            ) : (
              <Select required defaultValue="">
                <option value="" disabled>
                  Choose a person
                </option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fullName(p)} · {p.email}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field name="positionTitle" label="Position">
            <Select defaultValue={defaultPosition && copy.positions.includes(defaultPosition) ? defaultPosition : copy.positions[0]}>
              {copy.positions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Field>
          {hasTerm ? (
            <div className="grid grid-cols-2 gap-4">
              <Field name="termStart" label="Term start" optional>
                <Input type="date" />
              </Field>
              <Field name="termEnd" label="Term end" optional>
                <Input type="date" />
              </Field>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Saving…">
              <UserPlus /> Appoint
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
