"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, Plus } from "lucide-react";
import { createEvent } from "@/actions/events";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { EVENT_TYPE_LABELS } from "@/lib/constants";

/**
 * Propose an event with a title. Everything else stays on the full form, one button away.
 * `trigger` is only for callers that are already client components (the sidebar). Server
 * pages pass `appearance` so the button is created here and can open the dialog.
 */
export function QuickEventDialog({
  branchId,
  branchSlug,
  chapterId,
  chapters = [],
  label = "Propose an event",
  appearance = "gradient",
  trigger,
}: {
  branchId: string;
  branchSlug: string;
  /** Pre-selects a chapter when proposing from that chapter's page. */
  chapterId?: string;
  /** The chapters this person is an officer of. Without them the event is for the whole branch. */
  chapters?: { id: string; name: string }[];
  label?: string;
  appearance?: "gradient" | "header" | "empty" | "chapter";
  trigger?: React.ReactNode;
}) {
  // Open on this page only: the sidebar's dialog outlives the page, and would still be there after
  // the proposal was sent and its event page opened.
  const pathname = usePathname();
  const router = useRouter();
  const [openOn, setOpenOn] = React.useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null);

  /** To the full form, with what was typed so far. */
  const addDetails = (e: React.MouseEvent<HTMLButtonElement>) => {
    const typed = new FormData(e.currentTarget.form!);
    const params = new URLSearchParams({ type: String(typed.get("type")) });
    const title = String(typed.get("title")).trim();
    if (title) params.set("title", title);
    const chapter = String(typed.get("chapterIds") ?? "");
    if (chapter) params.set("chapter", chapter);
    setOpen(false);
    router.push(`/b/${branchSlug}/events/new?${params}`);
  };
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
          {!chapterId && chapters.length ? (
            <Field name="chapterIds" label="Organised by">
              <Select defaultValue={chapters[0].id}>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value="">The whole Student Branch</option>
              </Select>
            </Field>
          ) : null}
          <DialogFooter className="justify-between">
            <Button variant="ghost" onClick={addDetails}>
              Add details
            </Button>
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
