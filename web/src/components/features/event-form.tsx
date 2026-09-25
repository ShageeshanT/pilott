import { createEvent, updateEvent } from "@/actions/events";
import type { Event } from "@/db/schema";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Select, Switch, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { EVENT_TYPE_LABELS } from "@/lib/constants";
import { fullName, toDateTimeLocal } from "@/lib/utils";

export function EventForm({
  branchId,
  branchSlug,
  chapters,
  people,
  event,
  canApprove,
  cancelHref,
}: {
  branchId: string;
  branchSlug: string;
  chapters: { id: string; name: string }[];
  people: { id: string; firstName: string; lastName: string }[];
  event?: Event;
  canApprove: boolean;
  cancelHref: string;
}) {
  const e = event;
  return (
    <ActionForm action={e ? updateEvent : createEvent} silent={!e}>
      <input type="hidden" name="branchId" value={branchId} />
      <input type="hidden" name="branchSlug" value={branchSlug} />
      {e ? <input type="hidden" name="eventId" value={e.id} /> : null}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 animate-fade-up">
          <CardHeader title="The event" description="What, when and where. You can change all of this later." />
          <CardContent className="space-y-4 pt-0">
            <FormError />
            <Field name="title" label="Title">
              <Input defaultValue={e?.title ?? ""} required placeholder="Industry Visit: WSO2 Colombo" autoFocus={!e} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="type" label="Type">
                <Select defaultValue={e?.type ?? "technical_session"}>
                  {(Object.keys(EVENT_TYPE_LABELS) as (keyof typeof EVENT_TYPE_LABELS)[]).map((t) => (
                    <option key={t} value={t}>
                      {EVENT_TYPE_LABELS[t]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field name="chapterId" label="Chapter" optional hint="Leave empty for a branch-wide event.">
                <Select defaultValue={e?.chapterId ?? ""}>
                  <option value="">Whole student branch</option>
                  {chapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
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

        <Card className="animate-fade-up stagger-1">
          <CardHeader title="Ownership" />
          <CardContent className="space-y-4 pt-0">
            <Field name="leadUserId" label="Event lead" hint="Leads the organizing committee. Defaults to you.">
              <Select defaultValue={e?.leadUserId ?? ""}>
                <option value="">Me</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fullName(p)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field name="budgetEstimate" label="Estimated budget (LKR)" optional>
              <Input defaultValue={e?.budgetEstimate ?? ""} inputMode="decimal" placeholder="45000" />
            </Field>
            {!e && canApprove ? (
              <div className="rounded-xl border border-line bg-canvas p-3.5">
                <Switch name="approveNow" label={<span className="font-semibold">Approve immediately</span>} />
                <p className="mt-1.5 pl-[3.1rem] text-xs text-ink-muted">Otherwise it starts as a proposal for officers to approve.</p>
              </div>
            ) : null}
          </CardContent>
          <CardFooter>
            <ButtonLink href={cancelHref} variant="ghost">
              Cancel
            </ButtonLink>
            <SubmitButton pendingText="Saving…">{e ? "Save changes" : canApprove ? "Create event" : "Send proposal"}</SubmitButton>
          </CardFooter>
        </Card>
      </div>
    </ActionForm>
  );
}
