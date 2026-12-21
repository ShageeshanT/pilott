"use client";

import * as React from "react";
import { Download, FileText, Pencil } from "lucide-react";
import { requestServiceLetter, updateServiceLetter } from "@/actions/volunteering";
import type { ServiceLetterStatus } from "@/db/schema";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { SERVICE_LETTER_STATUS_LABELS, SERVICE_LETTER_STATUS_ORDER } from "@/lib/constants";

export type LetterChip = { id: string; eventId: string | null; status: ServiceLetterStatus; adminNote: string | null };

/** Ask for an appreciation letter for one finished event. A declined request can be sent again. */
export function RequestLetterButton({ eventId, eventTitle, again = false }: { eventId: string; eventTitle: string; again?: boolean }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant={again ? "outline" : "secondary"}>
          <FileText /> {again ? "Ask again" : "Request letter"}
        </Button>
      </DialogTrigger>
      <DialogContent title="Appreciation letter" description={eventTitle}>
        <ActionForm key={String(open)} action={requestServiceLetter} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="eventId" value={eventId} />
          <FormError />
          <p className="text-[13px] text-ink-secondary">The SB ExCom writes one letter for this event. It usually takes about two weeks.</p>
          <Field name="note" label="Who is it for?" optional hint="A scholarship, an internship, or leave it blank.">
            <Textarea rows={3} maxLength={600} placeholder="Addressed to the faculty, for my internship file…" autoFocus />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Sending…">
              <FileText /> Send request
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

/** Status of the letter for one event on the volunteer's history. */
export function LetterActions({ eventId, eventTitle, letter }: { eventId: string; eventTitle: string; letter: LetterChip | null }) {
  if (!letter || letter.status === "rejected") {
    return (
      <div className="space-y-2">
        {letter?.status === "rejected" && letter.adminNote ? <p className="text-[12.5px] text-danger-dark">Declined: {letter.adminNote}</p> : null}
        <RequestLetterButton eventId={eventId} eventTitle={eventTitle} again={letter?.status === "rejected"} />
      </div>
    );
  }
  if (letter.status === "ready" || letter.status === "delivered") {
    return (
      <a href={`/api/service-letter/${letter.id}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
        <Download /> Download letter
      </a>
    );
  }
  return <p className="text-[12.5px] text-ink-muted">{letter.eventId ? "Letter requested. The SB ExCom is preparing it." : "This event is already on a letter you requested."}</p>;
}

/** One click for the SB ExCom: the volunteer can download the letter. */
export function MarkLetterReady({ requestId }: { requestId: string }) {
  return (
    <ActionForm action={updateServiceLetter}>
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="status" value="ready" />
      <SubmitButton size="xs" variant="secondary" pendingText="Saving…">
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
        <Button variant="outline" size="xs">
          <Pencil /> Update
        </Button>
      </DialogTrigger>
      <DialogContent title="Update the request" description={`${name}'s appreciation letter`}>
        <ActionForm key={String(open)} action={updateServiceLetter} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="requestId" value={requestId} />
          <FormError />
          <Field name="status" label="Status" hint="The volunteer can download the letter once it is ready.">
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
