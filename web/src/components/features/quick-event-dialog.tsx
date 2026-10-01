"use client";

import * as React from "react";
import { ArrowRight, CalendarDays, Plus } from "lucide-react";
import { createEvent } from "@/actions/events";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { EVENT_TYPE_LABELS } from "@/lib/constants";

/**
 * Propose an event with a title. Dates, venue, chapters and budget stay on the full form.
 * `trigger` is only for callers that are already client components (the sidebar). Server
 * pages pass `appearance` so the button is created here and can open the dialog.
 */
export function QuickEventDialog({
  branchId,
  branchSlug,
  chapterId,
  label = "Propose an event",
  appearance = "gradient",
  trigger,
}: {
  branchId: string;
  branchSlug: string;
  /** Pre-selects a chapter when proposing from that chapter's page. */
  chapterId?: string;
  label?: string;
  appearance?: "gradient" | "header" | "empty" | "chapter";
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <AppearanceButton appearance={appearance} label={label} />}</DialogTrigger>
      <DialogContent title="Propose an event" description="A title is enough. Add dates, venue and budget once it is approved.">
        <ActionForm key={String(open)} action={createEvent} className="space-y-4">
          <input type="hidden" name="branchId" value={branchId} />
          <input type="hidden" name="branchSlug" value={branchSlug} />
          {chapterId ? <input type="hidden" name="chapterIds" value={chapterId} /> : null}
          <FormError />
          <Field name="title" label="Title">
            <Input required autoFocus minLength={3} maxLength={160} placeholder="Industry Visit: WSO2 Colombo" />
          </Field>
          <Field name="type" label="Type">
            <Select defaultValue="technical_session">
              {(Object.keys(EVENT_TYPE_LABELS) as (keyof typeof EVENT_TYPE_LABELS)[]).map((t) => (
                <option key={t} value={t}>
                  {EVENT_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
          <DialogFooter className="justify-between">
            <ButtonLink href={`/b/${branchSlug}/events/new`} variant="ghost" size="sm">
              Add details
            </ButtonLink>
            <SubmitButton pendingText="Sending…">Send proposal</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

function AppearanceButton({
  appearance,
  label,
  ...props
}: React.ComponentProps<typeof Button> & { appearance: "gradient" | "header" | "empty" | "chapter"; label: string }) {
  if (appearance === "header") {
    return (
      <Button variant="gradient" {...props}>
        {label} <ArrowRight />
      </Button>
    );
  }
  if (appearance === "empty") return <Button {...props}>{label}</Button>;
  if (appearance === "chapter") {
    return (
      <Button variant="secondary" size="sm" {...props}>
        <CalendarDays /> {label}
      </Button>
    );
  }
  return (
    <Button variant="gradient" {...props}>
      <Plus /> {label}
    </Button>
  );
}
