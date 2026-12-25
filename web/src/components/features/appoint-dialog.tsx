"use client";

import * as React from "react";
import { UserPlus } from "lucide-react";
import { assignBranchOfficer, assignChapterOfficer, assignEventOfficer } from "@/actions/roles";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { PersonPicker } from "@/components/ui/person-picker";
import { SubmitButton } from "@/components/ui/submit-button";
import { BRANCH_POSITIONS, CHAPTER_POSITIONS, EVENT_POSITIONS } from "@/lib/constants";
import { fullName } from "@/lib/utils";

export type PersonOption = { id: string; firstName: string; lastName: string; email: string; canChair?: boolean };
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
  canAppointChair = true,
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
  /** Student Branch account or ExCom. Event OC cannot name the Chair. */
  canAppointChair?: boolean;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [innerOpen, setInnerOpen] = React.useState(false);
  const isOpen = open ?? innerOpen;
  const setOpen = onOpenChange ?? setInnerOpen;
  const copy = COPY[mode];
  const positions = mode === "event" && !canAppointChair ? copy.positions.filter((p) => p !== "Chair") : copy.positions;
  const initialPosition = defaultPosition && positions.includes(defaultPosition) ? defaultPosition : positions[0];
  const [position, setPosition] = React.useState(initialPosition);
  React.useEffect(() => {
    if (isOpen) setPosition(initialPosition);
  }, [isOpen, initialPosition]);
  const listed = mode === "event" && position === "Chair" ? people.filter((p) => p.canChair) : people;
  const preset = presetUserId ? listed.find((p) => p.id === presetUserId) : undefined;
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
            {presetUserId && !preset && position === "Chair" ? (
              <p className="text-sm text-ink-secondary">This person is a volunteer. Only SB or chapter ExCom can chair an event. Pick Vice Chair or another seat, or appoint an officer.</p>
            ) : preset ? (
              <div>
                <input type="hidden" name="userId" value={preset.id} />
                <Input name="" value={`${fullName(preset)} · ${preset.email}`} readOnly />
              </div>
            ) : listed.length ? (
              <PersonPicker key={`${position}-${listed.length}`} people={listed} required showEmail />
            ) : (
              <p className="text-sm text-ink-secondary">No ExCom officers in the list. Appoint someone to the SB or a chapter ExCom first.</p>
            )}
          </Field>
          <Field
            name="positionTitle"
            label="Position"
            hint={mode === "event" ? (canAppointChair ? "Chair is appointed by the Student Branch account or ExCom. Volunteers cannot chair." : "The Student Branch account or ExCom appoints the Chair. You can fill the other seats.") : undefined}
          >
            <Select value={position} onChange={(e) => setPosition(e.target.value)}>
              {positions.map((p) => (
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
