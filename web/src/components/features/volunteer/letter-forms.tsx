"use client";

import * as React from "react";
import { FileText, Pencil } from "lucide-react";
import { requestServiceLetter, updateServiceLetter } from "@/actions/volunteering";
import type { ServiceLetterStatus } from "@/db/schema";
import { ActionForm, FormError, useFieldError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { SERVICE_LETTER_STATUS_LABELS, SERVICE_LETTER_STATUS_ORDER } from "@/lib/constants";

export type LetterExperience = { eventId: string; title: string; where: string; role: string; verified: boolean };

function ExperiencePicker({ experiences }: { experiences: LetterExperience[] }) {
  const error = useFieldError("eventIds");
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium text-ink-secondary">Experiences to include</p>
      <div className="space-y-2">
        {experiences.map((e) => (
          <label
            key={e.eventId}
            className="flex cursor-pointer items-start gap-3 rounded-xl bg-raised px-3.5 py-2.5 ring-1 ring-transparent transition-colors duration-200 has-[:checked]:bg-primary-bg has-[:checked]:ring-primary-ring"
          >
            <input type="checkbox" name="eventIds" value={e.eventId} defaultChecked className="mt-0.5 size-4 shrink-0 accent-primary" />
            <span className="min-w-0 text-[13px]">
              <span className="block truncate font-semibold">{e.title}</span>
              <span className="block truncate text-ink-muted">
                {e.where} · {e.role}
                {e.verified ? "" : " · feedback not verified yet"}
              </span>
            </span>
          </label>
        ))}
      </div>
      {error ? <p className="mt-1 text-[11.5px] font-medium text-danger">{error}</p> : null}
    </div>
  );
}

/** Ask for this year's service letter: when it is needed and which finished events it should cover. */
export function ServiceLetterForm({ branchId, minDate, experiences }: { branchId: string; minDate: string; experiences: LetterExperience[] }) {
  return (
    <ActionForm action={requestServiceLetter} className="space-y-5">
      <input type="hidden" name="branchId" value={branchId} />
      <FormError />
      <Field name="neededBy" label="When do you need it by?" hint="At least a month from today. The letter itself takes about two weeks." className="max-w-64">
        <Input type="date" min={minDate} defaultValue={minDate} required />
      </Field>
      <ExperiencePicker experiences={experiences} />
      <Field name="note" label="Anything the ExCom should know?" optional>
        <Textarea rows={3} maxLength={600} placeholder="Who it is addressed to, or what it is for…" />
      </Field>
      <SubmitButton pendingText="Sending…">
        <FileText /> Send request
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
      <DialogContent title="Update the request" description={`${name}'s service letter`}>
        <ActionForm key={String(open)} action={updateServiceLetter} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="requestId" value={requestId} />
          <FormError />
          <Field name="status" label="Status" hint="The volunteer can download the letter once it is ready or delivered.">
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
