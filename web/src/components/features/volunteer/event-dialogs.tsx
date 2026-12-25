"use client";

import * as React from "react";
import { BadgeCheck, HandHeart, UserPlus } from "lucide-react";
import { askToLeaveOc, askToVolunteer, inviteVolunteer, verifyFeedback } from "@/actions/volunteering";
import { ActionForm, FormError, useFieldError } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { LEADERSHIP_POLL_LABELS, OC_ROLES } from "@/lib/constants";
import { fullName } from "@/lib/utils";

const pill =
  "flex cursor-pointer items-center justify-center rounded-xl bg-raised px-3 py-2 text-[13px] font-medium text-ink-secondary ring-1 ring-transparent transition-colors duration-200 hover:text-ink has-[:checked]:bg-primary-bg has-[:checked]:text-primary-text has-[:checked]:ring-primary-ring has-[:focus-visible]:ring-primary";

/** A volunteer asks to join an event's OC, with an optional line about what they can do. */
export function AskToVolunteerDialog({ eventId, eventTitle, disabled, disabledReason }: { eventId: string; eventTitle: string; disabled?: boolean; disabledReason?: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" disabled={disabled} title={disabled ? disabledReason : undefined}>
          <HandHeart /> Volunteer for this
        </Button>
      </DialogTrigger>
      <DialogContent title="Volunteer for this event" description={eventTitle}>
        <ActionForm key={String(open)} action={askToVolunteer} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="eventId" value={eventId} />
          <FormError />
          <Field name="note" label="What would you like to help with?" optional hint="The organisers see this when they confirm your seat.">
            <Textarea rows={3} maxLength={300} placeholder="Design, registration desk, photography…" autoFocus />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Sending…">Ask to join</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

/** A registered volunteer asks to leave, with a reason an officer must accept. */
export function LeaveOcDialog({ eventId, eventTitle }: { eventId: string; eventTitle: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          Leave the OC
        </Button>
      </DialogTrigger>
      <DialogContent title="Ask to leave this OC" description={eventTitle}>
        <ActionForm key={String(open)} action={askToLeaveOc} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="eventId" value={eventId} />
          <FormError />
          <Field name="reason" label="Why do you need to leave?" hint="An officer reads this before they remove you. You stay on the OC until they approve.">
            <Textarea rows={4} minLength={10} maxLength={400} required placeholder="I have an exam clash that week…" autoFocus />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Stay
            </Button>
            <SubmitButton pendingText="Sending…">Send leave request</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

export type InvitePerson = { id: string; firstName: string; lastName: string; email: string };

/** The organisers pick someone for the OC: invite them (they confirm) or add them straight away. */
export function InviteVolunteerDialog({ eventId, people }: { eventId: string; people: InvitePerson[] }) {
  const [open, setOpen] = React.useState(false);
  const listId = React.useId();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <UserPlus /> Add volunteer
        </Button>
      </DialogTrigger>
      <DialogContent title="Add a volunteer" description="For people helping on the day who are not on the committee or a team.">
        <ActionForm key={String(open)} action={inviteVolunteer} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="eventId" value={eventId} />
          <FormError />
          <Field name="userId" label="Person">
            <Select required defaultValue="">
              <option value="" disabled>
                Choose a person
              </option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {fullName(p)} · {p.email}
                </option>
              ))}
            </Select>
          </Field>
          <Field name="role" label="What they will do" hint="Shown on their record and their service letter.">
            <Input list={listId} defaultValue="OC Member" maxLength={60} required />
          </Field>
          <datalist id={listId}>
            {OC_ROLES.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
          <div className="grid grid-cols-2 gap-2">
            <label className={pill}>
              <input type="radio" name="mode" value="invite" defaultChecked className="sr-only" />
              Invite, they confirm
            </label>
            <label className={pill}>
              <input type="radio" name="mode" value="add" className="sr-only" />
              Add right away
            </label>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Saving…">
              <UserPlus /> Add
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

function RatingField() {
  const error = useFieldError("performanceRating");
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium text-ink-secondary">Performance</p>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={pill}>
            <input type="radio" name="performanceRating" value={n} required className="sr-only" />
            {n}
          </label>
        ))}
      </div>
      {error ? <p className="mt-1 text-[11.5px] font-medium text-danger">{error}</p> : <p className="mt-1.5 text-[12px] text-ink-muted">1 is poor, 5 is outstanding.</p>}
    </div>
  );
}

export type FeedbackToVerify = { id: string; name: string; role: string; impactStatement: string; skills: string[]; hours: number };

/** Confirm a volunteer's account of the event: the hours, a recommendation for their record, and a private assessment. */
export function VerifyFeedbackDialog({ feedback }: { feedback: FeedbackToVerify }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="xs">
          <BadgeCheck /> Verify
        </Button>
      </DialogTrigger>
      <DialogContent size="lg" title={`Verify ${feedback.name}'s feedback`} description={feedback.role}>
        <div className="mb-4 rounded-2xl bg-raised/70 p-4">
          <p className="kicker">In their words</p>
          <p className="mt-1 whitespace-pre-line text-[13px] text-ink-secondary">{feedback.impactStatement}</p>
          {feedback.skills.length ? (
            <div className="mt-2.5 flex flex-wrap gap-1">
              {feedback.skills.map((s) => (
                <Badge key={s} color="cyan" size="xs">
                  {s}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
        <ActionForm key={String(open)} action={verifyFeedback} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="feedbackId" value={feedback.id} />
          <FormError />
          <Field name="hours" label="Hours to put on their record" hint={`They reported ${feedback.hours}. Change it if that is off.`} className="max-w-80">
            <Input type="number" min={0} max={500} defaultValue={feedback.hours} required />
          </Field>
          <Field name="excomComment" label="Recommendation" hint="Two or three sentences. Shown on their record and quoted in their service letter.">
            <Textarea rows={3} required minLength={10} maxLength={600} placeholder="Ran the registration desk on her own and kept the queue moving all morning…" />
          </Field>
          <div className="rounded-2xl bg-raised/50 p-4">
            <p className="mb-3 text-[12.5px] text-ink-muted">Private to the ExCom. The volunteer never sees these two.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <RatingField />
              <Field name="leadershipPoll" label="Ready for more?">
                <Select defaultValue="not_ready">
                  {(Object.keys(LEADERSHIP_POLL_LABELS) as (keyof typeof LEADERSHIP_POLL_LABELS)[]).map((k) => (
                    <option key={k} value={k}>
                      {LEADERSHIP_POLL_LABELS[k]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Verifying…">
              <BadgeCheck /> Verify
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
