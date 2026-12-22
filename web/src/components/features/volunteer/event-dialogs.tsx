"use client";

import * as React from "react";
import { BadgeCheck, Check, HandHeart, UserPlus } from "lucide-react";
import { acceptJoinRequest } from "@/actions/join-requests";
import { askToVolunteer, inviteVolunteer, verifyFeedback } from "@/actions/volunteering";
import { HoursField } from "@/components/features/hours/hours-field";
import { ActionForm, FormError, useFieldError } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { LEADERSHIP_POLL_LABELS, OC_ROLES } from "@/lib/constants";
import { findPlace, type Place } from "@/lib/event-places";
import { cn, nameAndHandle } from "@/lib/utils";

const pill =
  "relative flex cursor-pointer items-center justify-center rounded-xl bg-raised px-3 py-2 text-[13px] font-medium text-ink-secondary ring-1 ring-transparent transition-colors duration-200 hover:text-ink touch:min-h-11 has-[:checked]:bg-primary-bg has-[:checked]:text-primary-text has-[:checked]:ring-primary-ring has-[:focus-visible]:ring-primary has-[:disabled]:pointer-events-none has-[:disabled]:opacity-50";

/** One line per job with the places left; the full ones are shown but cannot be picked. */
function JobPicker({ places }: { places: Place[] }) {
  const error = useFieldError("role");
  const open = places.filter((p) => p.left > 0);
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] font-medium text-ink-secondary">What would you like to do?</legend>
      <div className="space-y-1.5">
        {places.map((p) => (
          <label key={p.role} className={cn(pill, "justify-between gap-3 text-left")}>
            <input type="radio" name="role" value={p.role} required disabled={!p.left} defaultChecked={open.length === 1 && open[0] === p} className="sr-only" />
            <span className="min-w-0 break-words">{p.role}</span>
            <span className="shrink-0 text-[12px] font-normal tabular-nums">{p.left ? `${p.left} of ${p.slots} left` : "Full"}</span>
          </label>
        ))}
        <label className={cn(pill, "justify-start text-left")}>
          <input type="radio" name="role" value="" required className="sr-only" />
          Anything, wherever you need people
        </label>
      </div>
      {error ? <p className="mt-1 text-[11.5px] font-medium text-danger-dark">{error}</p> : null}
    </fieldset>
  );
}

/** A volunteer asks to join an event: which job, and an optional line about themselves. */
export function AskToVolunteerDialog({ eventId, eventTitle, places, label = "Ask to join", size = "sm" }: { eventId: string; eventTitle: string; places: Place[]; label?: string; size?: "sm" | "lg" }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size={size}>
          <HandHeart /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent title="Ask to join" description={eventTitle}>
        <ActionForm key={String(open)} action={askToVolunteer} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="eventId" value={eventId} />
          <FormError />
          {places.length ? <JobPicker places={places} /> : null}
          <Field name="note" label={places.length ? "Anything they should know?" : "What would you like to help with?"} optional hint="The organisers see this when they answer.">
            <Textarea rows={3} maxLength={300} placeholder={places.length ? "I have done this before, I am free all day…" : "Design, registration desk, photography…"} autoFocus={!places.length} />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Sending…">Send request</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The organisers say yes to someone who asked. One tap when the job they picked has a place left;
 * otherwise a short dialog to give them another one, so a job never ends up with more people than places.
 */
export function AcceptRequestButton({ seatId, name, askedFor, places, size = "sm" }: { seatId: string; name: string; askedFor: string; places: Place[]; size?: "xs" | "sm" }) {
  const [open, setOpen] = React.useState(false);
  const wanted = findPlace(places, askedFor);
  if (!places.length || wanted?.left) {
    return (
      <ConfirmButton action={acceptJoinRequest} payload={{ seatId }} size={size}>
        <Check /> Accept
      </ConfirmButton>
    );
  }
  const free = places.filter((p) => p.left > 0);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size={size}>
          <Check /> Accept
        </Button>
      </DialogTrigger>
      <DialogContent title={`Give ${name} a job`} description={wanted ? `They asked for ${wanted.role}, but it is full now.` : "They are happy to do anything."}>
        <ActionForm key={String(open)} action={acceptRequest} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="seatId" value={seatId} />
          <FormError />
          <Field name="role" label="Job" hint={free.length ? undefined : "Every place is taken. They can still come along as an extra pair of hands."}>
            <Select defaultValue={free[0]?.role ?? "Volunteer"}>
              {free.map((p) => (
                <option key={p.role} value={p.role}>
                  {p.role} ({p.left} left)
                </option>
              ))}
              <option value="Volunteer">Volunteer, no set job</option>
            </Select>
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Saving…">
              <Check /> Accept
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

const acceptRequest: React.ComponentProps<typeof ActionForm>["action"] = (_prev, fd) => acceptJoinRequest(fd);

export type InvitePerson = { id: string; firstName: string; lastName: string; handle?: string | null };

/** The organisers pick someone: invite them (they confirm) or add them straight away. */
export function InviteVolunteerDialog({ eventId, people, places, over }: { eventId: string; people: InvitePerson[]; places: Place[]; /** The event has happened: nobody can accept an invitation any more. */ over: boolean }) {
  const [open, setOpen] = React.useState(false);
  const listId = React.useId();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <UserPlus /> Add volunteer
        </Button>
      </DialogTrigger>
      <DialogContent title="Add a volunteer" description={over ? "For someone who helped but was never added. They can then write down their hours." : "For someone helping who is not on the committee or a team."}>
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
                  {nameAndHandle(p)}
                </option>
              ))}
            </Select>
          </Field>
          <Field name="role" label={over ? "What they did" : "What they will do"} hint="Shown on their history and their appreciation letter.">
            {places.length ? (
              <Select defaultValue={places.find((p) => over || p.left > 0)?.role ?? "Volunteer"}>
                {places.map((p) => (
                  // Afterwards it is a record of what happened, so a full job can still be picked.
                  <option key={p.role} value={p.role} disabled={!over && !p.left}>
                    {over ? p.role : `${p.role} (${p.left ? `${p.left} left` : "full"})`}
                  </option>
                ))}
                <option value="Volunteer">Volunteer, no set job</option>
              </Select>
            ) : (
              <Input list={listId} defaultValue="Volunteer" maxLength={60} required />
            )}
          </Field>
          <datalist id={listId}>
            {OC_ROLES.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
          {over ? null : (
            <div className="grid gap-2 min-[360px]:grid-cols-2">
              <label className={pill}>
                <input type="radio" name="mode" value="invite" defaultChecked className="sr-only" />
                Invite, they confirm
              </label>
              <label className={pill}>
                <input type="radio" name="mode" value="add" className="sr-only" />
                Add right away
              </label>
            </div>
          )}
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
      {error ? <p className="mt-1 text-[11.5px] font-medium text-danger-dark">{error}</p> : <p className="mt-1.5 text-[12px] text-ink-muted">1 is poor, 5 is outstanding.</p>}
    </div>
  );
}

/** `stamp` says which version of their words was on the screen. */
export type FeedbackToVerify = { id: string; stamp: string; name: string; role: string; impactStatement: string; skills: string[]; hours: number };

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
          <input type="hidden" name="seen" value={`${feedback.id}:${feedback.stamp}`} />
          <FormError />
          <HoursField wrote={feedback.hours} />
          <Field name="excomComment" label="Recommendation" hint="Two or three sentences. Shown on their history and quoted in their appreciation letter.">
            <Textarea rows={3} required minLength={10} maxLength={600} placeholder="Ran the registration desk alone and kept the queue moving all morning…" />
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
