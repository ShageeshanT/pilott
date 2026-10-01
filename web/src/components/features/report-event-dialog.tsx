"use client";

import * as React from "react";
import { submitReport } from "@/actions/events";
import type { Event } from "@/db/schema";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

type ReportEvent = Pick<Event, "id" | "title" | "attendeeCount" | "guestCount" | "budgetActual" | "reportNotes" | "reportSubmittedAt">;

/** Attendees are the only required field. Submitting also marks the event reported. */
export function ReportEventDialog({
  event,
  label,
  variant = "primary",
  size = "sm",
}: {
  event: ReportEvent;
  label?: string;
  variant?: "primary" | "outline" | "secondary";
  size?: "xs" | "sm";
}) {
  const [open, setOpen] = React.useState(false);
  const filed = !!event.reportSubmittedAt;
  const text = label ?? (filed ? "Update report" : "File report");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={filed ? "outline" : variant} size={size}>
          {text}
        </Button>
      </DialogTrigger>
      <DialogContent title={filed ? "Update report" : "File the report"} description={event.title}>
        <ActionForm key={String(open)} action={submitReport} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="eventId" value={event.id} />
          <FormError />
          <Field name="attendeeCount" label="Attendees (IEEE members)">
            <Input type="number" min={0} defaultValue={event.attendeeCount ?? ""} required autoFocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="guestCount" label="Guests" optional>
              <Input type="number" min={0} defaultValue={event.guestCount ?? ""} />
            </Field>
            <Field name="budgetActual" label="Actual spend (LKR)" optional>
              <Input inputMode="decimal" defaultValue={event.budgetActual ?? ""} />
            </Field>
          </div>
          <Field name="reportNotes" label="Summary" optional hint="Outcomes, learnings, sponsors. Anything the Section report needs.">
            <Textarea rows={4} defaultValue={event.reportNotes ?? ""} />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Submitting…">{filed ? "Update report" : "Submit report"}</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
