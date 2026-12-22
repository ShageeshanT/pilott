"use client";

import * as React from "react";
import { FileText, Pencil } from "lucide-react";
import { cancelLetterRequest, requestServiceLetter, updateServiceLetter } from "@/actions/volunteering";
import type { ServiceLetterStatus } from "@/db/schema";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button, buttonVariants, type ButtonProps } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { LETTER_PURPOSES, SERVICE_LETTER_STATUS_LABELS, SERVICE_LETTER_STATUS_ORDER } from "@/lib/constants";

export type LetterChip = { id: string; eventId: string | null; status: ServiceLetterStatus; adminNote: string | null };

/** What the letter is for, and anything else the ExCom should know. The purpose is printed, the note is not. */
export function PurposeFields({ purpose, onPurpose, note, onNote }: { purpose?: string; onPurpose?: (v: string) => void; note?: string; onNote?: (v: string) => void }) {
  return (
    <>
      <Field name="purpose" label="What is it for?" hint="Printed in the letter, except for a general record.">
        <Select {...(onPurpose ? { value: purpose, onChange: (e) => onPurpose(e.target.value) } : { defaultValue: LETTER_PURPOSES[0] })}>
          {LETTER_PURPOSES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>
      </Field>
      <Field name="note" label="Note for the ExCom" optional hint="Only they see it.">
        <Textarea rows={3} maxLength={600} placeholder="I need it by the 20th" {...(onNote ? { value: note, onChange: (e) => onNote(e.target.value) } : {})} />
      </Field>
    </>
  );
}

/** Ask for an appreciation letter for one finished event. A declined request can be sent again. */
function RequestLetterButton({ eventId, eventTitle, again }: { eventId: string; eventTitle: string; again: boolean }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <FileText /> {again ? "Ask again" : "Ask for a letter"}
        </Button>
      </DialogTrigger>
      <DialogContent title="Ask for a letter" description={eventTitle}>
        <ActionForm key={String(open)} action={requestServiceLetter} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="eventId" value={eventId} />
          <FormError />
          <PurposeFields />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Sending…">Send request</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

/** Opens a letter as a PDF in a new tab, so the page they came from is still there. */
export function LetterLink({ letterId, about, variant = "secondary", size = "sm", children }: { letterId: string; about: string; children: React.ReactNode } & Pick<ButtonProps, "variant" | "size">) {
  return (
    <a href={`/api/service-letter/${letterId}`} target="_blank" rel="noopener" aria-label={`${typeof children === "string" ? children : "Open"}: ${about} (PDF)`} className={buttonVariants({ variant, size })}>
      <FileText /> {children}
    </a>
  );
}

/** Takes back a request while nobody has started on it. */
export function CancelLetterButton({ requestId }: { requestId: string }) {
  return (
    <ConfirmButton action={cancelLetterRequest} payload={{ requestId }} confirm="Cancel this request? You can ask again later." variant="ghost" size="sm">
      Cancel request
    </ConfirmButton>
  );
}

/** Status of the letter for one event on the volunteer's record. */
export function LetterActions({ eventId, eventTitle, letter }: { eventId: string; eventTitle: string; letter: LetterChip | null }) {
  if (!letter || letter.status === "rejected") {
    return (
      <div className="space-y-2">
        {letter?.adminNote ? <p className="break-words text-[12.5px] text-danger-dark">Letter declined: {letter.adminNote}</p> : null}
        <RequestLetterButton eventId={eventId} eventTitle={eventTitle} again={!!letter} />
      </div>
    );
  }
  if (letter.status === "ready" || letter.status === "delivered") {
    return (
      <LetterLink letterId={letter.id} about={eventTitle}>
        Open letter
      </LetterLink>
    );
  }
  return <p className="text-[12.5px] text-ink-muted">{letter.eventId ? "Letter asked for. The SB ExCom is on it." : "On a letter you asked for with other events."}</p>;
}

/** One click for the SB ExCom: the volunteer can open the letter. */
export function MarkLetterReady({ requestId }: { requestId: string }) {
  return (
    <ActionForm action={updateServiceLetter}>
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="status" value="ready" />
      <SubmitButton size="sm" pendingText="Saving…">
        Mark ready
      </SubmitButton>
    </ActionForm>
  );
}

/** SB ExCom: move a request along the queue and keep a note on it. */
export function LetterStatusDialog({ requestId, name, status, adminNote }: { requestId: string; name: string; status: ServiceLetterStatus; adminNote: string | null }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={`Update the request from ${name}`}>
          <Pencil /> Update
        </Button>
      </DialogTrigger>
      <DialogContent title="Update the request" description={`${name}'s appreciation letter`}>
        <ActionForm key={String(open)} action={updateServiceLetter} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="requestId" value={requestId} />
          <FormError />
          <Field name="status" label="Status" hint="The volunteer can open the letter once it is ready.">
            <Select defaultValue={status}>
              {SERVICE_LETTER_STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {SERVICE_LETTER_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field name="adminNote" label="Note" optional hint="Kept for the ExCom. If you reject the request, the volunteer sees it as the reason.">
            <Textarea rows={3} maxLength={1000} defaultValue={adminNote ?? ""} />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Saving…">Save</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
