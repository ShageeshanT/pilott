"use client";

import * as React from "react";
import { createEvent, updateEvent } from "@/actions/events";
import type { Event } from "@/db/schema";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Checkbox, Hint, Input, Select, Switch, Textarea } from "@/components/ui/input";
import { PersonPicker } from "@/components/ui/person-picker";
import { SubmitButton } from "@/components/ui/submit-button";
import { EVENT_TYPE_LABELS } from "@/lib/constants";
import { chapterShort, toDateTimeLocal } from "@/lib/utils";

function mayApproveNow(branchWide: boolean, picked: string[], approvable: string[]) {
  if (branchWide) return true;
  return picked.some((id) => approvable.includes(id));
}

export function EventForm({
  branchId,
  branchSlug,
  chapters,
  people,
  event,
  chapterIds,
  canApproveBranchWide = false,
  approvableChapterIds = [],
  pickChair = true,
  chairChapterIds = [],
  cancelHref,
}: {
  branchId: string;
  branchSlug: string;
  chapters: { id: string; name: string }[];
  people: { id: string; firstName: string; lastName: string; canChair?: boolean }[];
  event?: Event;
  /** The chapters already organising the event being edited. */
  chapterIds?: string[];
  /** SB ExCom / branch account: may approve even with no chapter picked. */
  canApproveBranchWide?: boolean;
  /** Chapter ids whose ExCom this person sits on. */
  approvableChapterIds?: string[];
  /** SB account or SB ExCom: may name the Chair even on a branch-wide event. */
  pickChair?: boolean;
  /** Chapter ids whose ExCom may name the Chair once that chapter is organising the event. */
  chairChapterIds?: string[];
  cancelHref: string;
}) {
  const e = event;
  const [picked, setPicked] = React.useState<string[]>(() => [...(chapterIds ?? [])]);
  const approveNow = !e && mayApproveNow(canApproveBranchWide, picked, approvableChapterIds);
  const showChair = pickChair || picked.some((id) => chairChapterIds.includes(id));

  function toggleChapter(id: string, on: boolean) {
    setPicked((cur) => (on ? (cur.includes(id) ? cur : [...cur, id]) : cur.filter((x) => x !== id)));
  }

  return (
    <ActionForm action={e ? updateEvent : createEvent} silent={!e}>
      <input type="hidden" name="branchId" value={branchId} />
      <input type="hidden" name="branchSlug" value={branchSlug} />
      {e ? <input type="hidden" name="eventId" value={e.id} /> : null}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="The event" description="What, when and where. You can change all of this later." />
          <CardContent className="space-y-4 pt-0">
            <FormError />
            <Field name="title" label="Title">
              <Input defaultValue={e?.title ?? ""} required placeholder="Industry Visit: WSO2 Colombo" autoFocus={!e} />
            </Field>
            <Field name="type" label="Type" className="sm:w-1/2 sm:pr-2">
              <Select defaultValue={e?.type ?? "technical_session"}>
                {(Object.keys(EVENT_TYPE_LABELS) as (keyof typeof EVENT_TYPE_LABELS)[]).map((t) => (
                  <option key={t} value={t}>
                    {EVENT_TYPE_LABELS[t]}
                  </option>
                ))}
              </Select>
            </Field>
            {chapters.length ? (
              <div role="group" aria-labelledby="organised-by">
                <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[12px] font-medium text-ink-secondary">
                  <span id="organised-by">Organised by</span>
                  <span className="text-[9.5px] font-normal text-ink-muted">Optional</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {chapters.map((c) => (
                    <label
                      key={c.id}
                      title={c.name}
                      className="inline-flex h-9 cursor-pointer select-none items-center gap-2 rounded-full bg-raised px-3.5 text-[13px] font-medium text-ink-secondary transition-colors duration-200 hover:bg-line-strong hover:text-ink has-[:checked]:bg-primary-bg has-[:checked]:text-ink"
                    >
                      <Checkbox
                        name="chapterIds"
                        value={c.id}
                        checked={picked.includes(c.id)}
                        onChange={(ev) => toggleChapter(c.id, ev.target.checked)}
                        className="size-3.5"
                      />
                      {chapterShort(c.name)}
                    </label>
                  ))}
                </div>
                <Hint>Pick one chapter, or several for a collab. Leave them all off for a branch-wide event.</Hint>
              </div>
            ) : null}
            <Field name="description" label="Description" optional>
              <Textarea defaultValue={e?.description ?? ""} rows={5} placeholder="Goal, audience, agenda…" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="startsAt" label="Starts" optional>
                <Input type="datetime-local" defaultValue={toDateTimeLocal(e?.startsAt)} />
              </Field>
              <Field name="endsAt" label="Ends" optional>
                <Input type="datetime-local" defaultValue={toDateTimeLocal(e?.endsAt)} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
              <Field name="venue" label="Venue" optional>
                <Input defaultValue={e?.venue ?? ""} placeholder="Auditorium, company address, or meeting link" />
              </Field>
              <div className="pt-7">
                <Switch name="isOnline" defaultChecked={e?.isOnline ?? false} label="Online" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Committee" />
          <CardContent className="space-y-4 pt-0">
            {showChair ? (
            <Field name="leadUserId" label="Event chair" hint="Optional. Leave empty and appoint later. The proposer is not the Chair.">
              <PersonPicker people={people.filter((p) => p.canChair !== false)} defaultValue={e?.leadUserId ?? ""} emptyLabel="Not appointed yet" />
            </Field>
            ) : (
              <p className="text-xs text-ink-muted">You are proposing this event. The Student Branch account or ExCom appoints the Chair. You are not seated as Chair.</p>
            )}
            <Field name="budgetEstimate" label="Estimated budget (LKR)" optional>
              <Input defaultValue={e?.budgetEstimate ?? ""} inputMode="decimal" placeholder="45000" />
            </Field>
            {approveNow ? (
              <div className="rounded-2xl bg-raised/60 p-4">
                <Switch name="approveNow" label={<span className="font-semibold">Approve immediately</span>} />
                <p className="mt-1.5 pl-[3.1rem] text-xs text-ink-muted">Otherwise it starts as a proposal for the Student Branch account to approve.</p>
              </div>
            ) : null}
          </CardContent>
          <CardFooter>
            <ButtonLink href={cancelHref} variant="ghost">
              Cancel
            </ButtonLink>
            <SubmitButton pendingText="Saving…">{e ? "Save changes" : approveNow ? "Create event" : "Send proposal"}</SubmitButton>
          </CardFooter>
        </Card>
      </div>
    </ActionForm>
  );
}
