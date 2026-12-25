"use client";

import * as React from "react";
import { FileText, MessageSquare, Pencil, RefreshCw, Send } from "lucide-react";
import { closeLetterAppeal, postLetterMessage, reissueServiceLetter, requestServiceLetter, updateServiceLetter } from "@/actions/volunteering";
import type { ServiceLetterMessageKind, ServiceLetterStatus } from "@/db/schema";
import { ActionForm, FormError, useFieldError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { SERVICE_LETTER_STATUS_LABELS, SERVICE_LETTER_STATUS_ORDER } from "@/lib/constants";
import { formatRelative, fullName } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export type LetterThreadItem = {
  id: string;
  kind: ServiceLetterMessageKind;
  body: string;
  createdAt: Date | string;
  author: { firstName: string | null; lastName: string | null } | null;
};

const KIND_LABEL: Record<ServiceLetterMessageKind, string> = {
  appeal: "Appeal",
  comment: "Comment",
  reply: "Reply",
  reissue: "Re-issued",
};

const KIND_COLOR: Record<ServiceLetterMessageKind, "orange" | "zinc" | "sky" | "mint"> = {
  appeal: "orange",
  comment: "zinc",
  reply: "sky",
  reissue: "mint",
};

export function LetterThread({ items }: { items: LetterThreadItem[] }) {
  if (!items.length) return null;
  return (
    <ol className="mt-4 space-y-2">
      {items.map((m) => (
        <li key={m.id} className="rounded-xl bg-raised/70 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge color={KIND_COLOR[m.kind]} size="xs">
              {KIND_LABEL[m.kind]}
            </Badge>
            <span className="text-[12.5px] font-semibold">{m.author ? fullName(m.author) : "Someone"}</span>
            <span className="text-[11.5px] text-ink-muted">{formatRelative(m.createdAt)}</span>
          </div>
          <p className="mt-1.5 whitespace-pre-line text-[13px] text-ink-secondary">{m.body}</p>
        </li>
      ))}
    </ol>
  );
}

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

/** Volunteer: say what is wrong with the letter, or leave a comment for the ExCom. */
export function VolunteerLetterFollowUp({ requestId }: { requestId: string }) {
  return (
    <ActionForm action={postLetterMessage} className="mt-4 space-y-3" resetOnSuccess>
      <input type="hidden" name="requestId" value={requestId} />
      <FormError />
      <Field name="body" label="Appeal or comment" hint="If something is wrong on the letter — missing hours, the wrong event — say so here. The ExCom will review it.">
        <Textarea rows={3} maxLength={2000} required minLength={8} placeholder="The hours for IEEE Day are missing, and my name is spelled wrong on the PDF." />
      </Field>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <SubmitButton name="kind" value="appeal" pendingText="Sending…">
          <MessageSquare /> Send appeal
        </SubmitButton>
        <SubmitButton name="kind" value="comment" variant="secondary" pendingText="Sending…">
          Send comment
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

/** SB ExCom: thread, a reply, re-issue the PDF, or close the appeal. */
export function ExcomLetterReview({
  requestId,
  name,
  appealOpen,
  messages,
}: {
  requestId: string;
  name: string;
  appealOpen: boolean;
  messages: LetterThreadItem[];
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={appealOpen ? "secondary" : "ghost"} size="xs">
          <MessageSquare /> {appealOpen ? "Review appeal" : messages.length ? "Messages" : "Reply"}
        </Button>
      </DialogTrigger>
      <DialogContent title={appealOpen ? "Review the appeal" : "Letter messages"} description={`${name}'s service letter`}>
        <LetterThread items={messages} />
        <ActionForm key={`reply-${String(open)}`} action={postLetterMessage} className="mt-4 space-y-3" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="requestId" value={requestId} />
          <input type="hidden" name="kind" value="reply" />
          <FormError />
          <Field name="body" label="Reply">
            <Textarea rows={3} maxLength={2000} required minLength={8} placeholder="We checked the hours and will re-issue, or here is why the letter is already correct." />
          </Field>
          {appealOpen ? (
            <label className="flex items-center gap-2 text-[13px] text-ink-secondary">
              <Checkbox name="closeAppeal" defaultChecked />
              Close the appeal with this reply
            </label>
          ) : null}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Sending…">
              <Send /> Send reply
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
        <div className="mt-3 flex flex-wrap gap-2">
          <ActionForm action={reissueServiceLetter} onSuccess={() => setOpen(false)}>
            <input type="hidden" name="requestId" value={requestId} />
            <input type="hidden" name="body" value="The letter was prepared again from the latest verified hours. Download the new PDF." />
            <SubmitButton variant="secondary" size="sm" pendingText="Re-issuing…">
              <RefreshCw /> Re-issue letter
            </SubmitButton>
          </ActionForm>
          {appealOpen ? (
            <ActionForm action={closeLetterAppeal} onSuccess={() => setOpen(false)}>
              <input type="hidden" name="requestId" value={requestId} />
              <SubmitButton variant="ghost" size="sm" pendingText="Closing…">
                Close appeal
              </SubmitButton>
            </ActionForm>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
