import { createEvent, updateEvent } from "@/actions/events";
import type { Event, EventType } from "@/db/schema";
import { LeaveWhenSaved, MoreDetails } from "@/components/features/events/more-details";
import { RolesNeededField } from "@/components/features/events/roles-needed-field";
import { ChapterMark } from "@/components/ui/chapter-logo";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { AsOpened } from "@/components/ui/as-opened";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Checkbox, Hint, Input, Select, Switch, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { EVENT_TYPE_LABELS } from "@/lib/constants";
import { eventValues } from "@/lib/form-values";
import { chapterShort, fullName, toDateTimeLocal } from "@/lib/utils";

/** The fields under "More details", by the names the actions report errors with. */
const MORE = ["rolesNeeded", "joinBy", "estimatedHours", "albumUrl"];

export function EventForm({
  branchId,
  branchSlug,
  chapters,
  people,
  event,
  chapterIds,
  defaults,
  canApprove,
  cancelHref,
}: {
  branchId: string;
  branchSlug: string;
  chapters: { id: string; name: string }[];
  people: { id: string; firstName: string; lastName: string }[];
  event?: Event;
  /** The chapters already organising the event being edited. */
  chapterIds?: string[];
  /** What was already typed in the short dialog. */
  defaults?: { title?: string; type?: EventType };
  canApprove: boolean;
  cancelHref: string;
}) {
  const e = event;
  const organising = new Set(chapterIds ?? []);
  return (
    <ActionForm action={e ? updateEvent : createEvent} silent={!e}>
      <input type="hidden" name="branchId" value={branchId} />
      <input type="hidden" name="branchSlug" value={branchSlug} />
      {e ? <input type="hidden" name="eventId" value={e.id} /> : null}
      {e ? <AsOpened values={eventValues(e, chapterIds ?? [])} /> : null}
      {e ? <LeaveWhenSaved href={cancelHref} /> : null}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="The event" description="What, when and where. You can change all of this later." />
          <CardContent className="space-y-4 pt-0">
            <Field name="title" label="Title">
              <Input defaultValue={e?.title ?? defaults?.title ?? ""} required minLength={3} maxLength={160} placeholder="Industry Visit: WSO2 Colombo" autoFocus={!e} />
            </Field>
            <Field name="type" label="Type" className="sm:w-1/2 sm:pr-2">
              <Select defaultValue={e?.type ?? defaults?.type ?? "technical_session"}>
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
                  <span className="text-[11.5px] font-normal text-ink-muted">Optional</span>
                </div>
                {/* Plain checkboxes: tick one chapter, or several for a collab. */}
                <div className="flex flex-wrap gap-1.5">
                  {chapters.map((c) => (
                    <label
                      key={c.id}
                      title={c.name}
                      className="inline-flex h-9 touch:h-11 cursor-pointer select-none items-center gap-2 rounded-full bg-raised px-3.5 text-[13px] font-medium text-ink-secondary transition-colors duration-200 hover:bg-line-strong hover:text-ink has-[:checked]:bg-primary-bg has-[:checked]:text-ink"
                    >
                      <Checkbox name="chapterIds" value={c.id} defaultChecked={organising.has(c.id)} className="size-3.5" />
                      <ChapterMark name={c.name} size="xs" />
                      {chapterShort(c.name)}
                    </label>
                  ))}
                </div>
                <Hint>Pick one chapter, or several for a collab. Leave them all off for a branch-wide event.</Hint>
              </div>
            ) : null}
            <Field name="description" label="Description" optional>
              <Textarea defaultValue={e?.description ?? ""} rows={5} maxLength={4000} placeholder="Goal, audience, agenda…" />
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
                <Input defaultValue={e?.venue ?? ""} maxLength={200} placeholder="Auditorium, company address, or meeting link" />
              </Field>
              <div className="pt-7">
                <Switch name="isOnline" className="min-h-7" defaultChecked={e?.isOnline ?? false} label="Online" />
              </div>
            </div>
            <MoreDetails title="More details" hint="Volunteers needed, last day to join, hours, photos" fields={MORE} defaultOpen={!!e}>
              <RolesNeededField defaultValue={e?.rolesNeeded ?? []} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field name="joinBy" label="Last day to join" optional hint="Nobody can ask to join after this day.">
                  <Input type="date" defaultValue={e?.joinBy ?? ""} />
                </Field>
                <Field name="estimatedHours" label="Hours per volunteer" optional hint="Roughly, so people know what they sign up for.">
                  <Input type="number" inputMode="numeric" min={1} max={500} defaultValue={e?.estimatedHours ?? ""} placeholder="6" />
                </Field>
              </div>
              <Field name="albumUrl" label="Photo album" optional hint="A link to the photos, usually added after the event.">
                <Input type="url" inputMode="url" maxLength={500} defaultValue={e?.albumUrl ?? ""} placeholder="https://photos.app.goo.gl/…" />
              </Field>
            </MoreDetails>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Committee" />
          <CardContent className="space-y-4 pt-0">
            <Field name="leadUserId" label="Event chair" hint={e ? "Runs the organizing committee. The old chair stays on as Vice Chair." : "Runs the organizing committee."}>
              <Select defaultValue={e?.leadUserId ?? ""}>
                {/* Sent empty, an existing event keeps its chair. Needed for one who has since left the branch: without it the list would quietly start on someone else. */}
                {people.some((p) => p.id === e?.leadUserId) ? null : <option value="">{!e ? "Me" : e.leadUserId ? "Keep the current chair" : "Not appointed yet"}</option>}
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fullName(p)}
                  </option>
                ))}
              </Select>
            </Field>
            {e ? (
              <Field name="chairNames" label="Chaired by, without an account" optional hint="Names only, with a comma between them. It gives nobody any access.">
                <Input defaultValue={e.chairNames.join(", ")} maxLength={200} />
              </Field>
            ) : null}
            <Field name="budgetEstimate" label="Estimated budget (LKR)" optional>
              <Input defaultValue={e?.budgetEstimate ?? ""} inputMode="decimal" placeholder="45000" />
            </Field>
            {!e && canApprove ? (
              <div className="rounded-2xl bg-raised/60 p-4">
                <Switch name="approveNow" className="min-h-7" label={<span className="font-semibold">Approve immediately</span>} />
                <p className="mt-1.5 pl-[3.1rem] text-xs text-ink-muted">Otherwise it starts as a proposal for the ExCom to approve.</p>
              </div>
            ) : null}
            {/* Beside the button: on a phone the top of the form is off the screen when it is pressed. */}
            <FormError />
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
