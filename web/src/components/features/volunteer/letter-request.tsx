"use client";

import * as React from "react";
import { FileText } from "lucide-react";
import { requestCombinedLetter, requestServiceLetter } from "@/actions/volunteering";
import type { ActionState } from "@/lib/action-state";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { LETTER_PURPOSES } from "@/lib/constants";
import { pluralize } from "@/lib/utils";
import { PurposeFields } from "./letter-forms";

export type LetterEventOption = {
  id: string;
  title: string;
  when: string;
  /** Null until the ExCom has verified them. The letter leaves such hours out. */
  hours: number | null;
  /** Already on a letter they have or asked for. */
  covered: boolean;
};

/** One event goes through the per-event request, several become one letter. */
async function send(prev: ActionState, fd: FormData): Promise<ActionState> {
  const picked = fd.getAll("eventIds");
  if (picked.length !== 1) return requestCombinedLetter(prev, fd);
  fd.set("eventId", picked[0]);
  return requestServiceLetter(prev, fd);
}

const STEPS = ["Pick the events", "Say what it is for", "Check and send"];

/** Three light steps to one letter: which events, what for, send. */
export function LetterRequestDialog({ branchId, events }: { branchId: string; events: LetterEventOption[] }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <FileText /> Ask for a letter
        </Button>
      </DialogTrigger>
      {open ? <Wizard branchId={branchId} events={events} onClose={() => setOpen(false)} /> : null}
    </Dialog>
  );
}

function Wizard({ branchId, events, onClose }: { branchId: string; events: LetterEventOption[]; onClose: () => void }) {
  const [step, setStep] = React.useState(0);
  const [picked, setPicked] = React.useState<string[]>([]);
  const [purpose, setPurpose] = React.useState<string>(LETTER_PURPOSES[0]);
  const [note, setNote] = React.useState("");
  const heading = React.useRef<HTMLHeadingElement>(null);

  const chosen = events.filter((e) => picked.includes(e.id));
  const hours = chosen.reduce((sum, e) => sum + (e.hours ?? 0), 0);
  const unverified = chosen.filter((e) => e.hours == null).length;
  const repeat = chosen.length === 1 && chosen[0].covered;
  const total = chosen.length ? `${pluralize(chosen.length, "event")} · ${pluralize(hours, "verified hour")}` : "Nothing picked yet";

  const go = (to: number) => {
    setStep(to);
    // The button that was pressed may be gone on the next step, so the focus goes to its heading.
    requestAnimationFrame(() => heading.current?.focus());
  };
  const toggle = (id: string, on: boolean) => setPicked((p) => (on ? [...p, id] : p.filter((x) => x !== id)));

  return (
    <DialogContent title="Ask for a letter" description={`Step ${step + 1} of ${STEPS.length}`} size="lg">
      <ActionForm
        action={send}
        onSuccess={onClose}
        onKeyDown={(e) => {
          // Enter in a field would send the form before the last step.
          if (e.key === "Enter" && step < 2 && !(e.target instanceof HTMLTextAreaElement) && !(e.target instanceof HTMLButtonElement)) e.preventDefault();
        }}
      >
        <input type="hidden" name="branchId" value={branchId} />
        <h3 ref={heading} tabIndex={-1} className="mb-3 text-[15.5px] outline-none">
          {STEPS[step]}
        </h3>

        <div hidden={step !== 0}>
          {events.length > 1 ? (
            <label className="flex min-h-9 cursor-pointer items-center gap-3 px-3 text-[13px] font-medium text-ink-secondary touch:min-h-11">
              <Checkbox checked={picked.length === events.length} onChange={(e) => setPicked(e.target.checked ? events.map((x) => x.id) : [])} />
              All of them
            </label>
          ) : null}
          <ul className="space-y-1.5">
            {events.map((e) => (
              <li key={e.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl bg-raised/70 px-3 py-2.5 transition-colors hover:bg-hover has-[:checked]:bg-primary-soft">
                  <Checkbox name="eventIds" value={e.id} checked={picked.includes(e.id)} onChange={(x) => toggle(e.id, x.target.checked)} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 break-words text-[14px] font-medium">{e.title}</span>
                    <span className="block text-[12.5px] text-ink-muted">
                      {e.when} · {e.hours == null ? "hours not verified yet" : pluralize(e.hours, "hour")}
                    </span>
                  </span>
                  {e.covered ? (
                    <Badge size="xs" className="shrink-0">
                      Has a letter
                    </Badge>
                  ) : null}
                </label>
              </li>
            ))}
          </ul>
          {repeat ? <p className="mt-3 text-[13px] text-warning-dark">You already have a letter for this event. Pick another one too to put them on one letter.</p> : null}
        </div>

        <div hidden={step !== 1} className="space-y-4">
          <PurposeFields purpose={purpose} onPurpose={setPurpose} note={note} onNote={setNote} />
        </div>

        <div hidden={step !== 2} className="space-y-3 text-[13.5px]">
          <FormError />
          <ul className="space-y-1">
            {chosen.map((e) => (
              <li key={e.id} className="flex gap-3">
                <span className="min-w-0 flex-1 break-words">{e.title}</span>
                <span className="shrink-0 tabular-nums text-ink-muted">{e.hours == null ? "Not verified" : `${e.hours} h`}</span>
              </li>
            ))}
          </ul>
          <p>
            <span className="text-ink-muted">For: </span>
            {purpose}
          </p>
          {note.trim() ? (
            <p className="whitespace-pre-line break-words">
              <span className="text-ink-muted">Note: </span>
              {note.trim()}
            </p>
          ) : null}
          {unverified ? <p className="text-ink-secondary">Hours that are not verified yet are left out of the letter.</p> : null}
          <p className="text-ink-secondary">The SB ExCom usually needs about two weeks. You get a notification when it is ready.</p>
        </div>

        <DialogFooter className="justify-between">
          <p aria-live="polite" className="text-[13px] font-medium tabular-nums text-ink-secondary">
            {total}
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={step ? () => go(step - 1) : onClose}>
              {step ? "Back" : "Cancel"}
            </Button>
            {step < 2 ? (
              <Button key="next" onClick={() => go(step + 1)} disabled={!chosen.length || repeat}>
                Next
              </Button>
            ) : (
              <SubmitButton key="send" pendingText="Sending…">
                Send request
              </SubmitButton>
            )}
          </div>
        </DialogFooter>
      </ActionForm>
    </DialogContent>
  );
}
