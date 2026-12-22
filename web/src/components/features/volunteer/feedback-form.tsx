"use client";

import * as React from "react";
import { CheckCircle2, Send } from "lucide-react";
import { submitFeedback } from "@/actions/volunteering";
import { ActionForm, FormError, useFieldError } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { SKILLS } from "@/lib/constants";

function SkillPicker({ picked }: { picked: string[] }) {
  const error = useFieldError("skills");
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium text-ink-secondary">Skills you used or built</p>
      {/* One column on the narrowest phones: two would break "Management" in the middle. */}
      <div className="grid gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
        {SKILLS.map((s) => (
          <label
            key={s}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-raised px-3 py-2 touch:min-h-11 text-[13px] text-ink-secondary ring-1 ring-transparent transition-colors duration-200 hover:text-ink has-[:checked]:bg-primary-bg has-[:checked]:text-primary-text has-[:checked]:ring-primary-ring"
          >
            <input type="checkbox" name="skills" value={s} defaultChecked={picked.includes(s)} className="size-3.5 shrink-0 accent-primary" />
            <span className="min-w-0 break-words leading-tight">{s}</span>
          </label>
        ))}
      </div>
      {error ? <p className="mt-1 text-[11.5px] font-medium text-danger-dark">{error}</p> : <p className="mt-1.5 text-[12px] text-ink-muted">Pick up to 8. They show on your record once verified.</p>}
    </div>
  );
}

/** What a volunteer did on an event that is over: impact, skills and hours. Editable until verified. */
export function FeedbackForm({
  eventId,
  backHref,
  defaults,
}: {
  eventId: string;
  backHref: string;
  defaults: { impactStatement?: string; skills?: string[]; hours?: number };
}) {
  const [sent, setSent] = React.useState(false);
  if (sent) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center animate-pop">
        <span className="grid size-14 place-items-center rounded-full bg-success-bg text-success">
          <CheckCircle2 className="size-7" />
        </span>
        <div>
          <h2 className="text-[1.15rem]">Feedback sent</h2>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-ink-secondary">It is with the ExCom now. Once they verify it, the hours and skills land on your record.</p>
        </div>
        <ButtonLink href={backHref} variant="outline">
          Back to my volunteering
        </ButtonLink>
      </div>
    );
  }
  return (
    <ActionForm action={submitFeedback} className="space-y-5" onSuccess={() => setSent(true)} silent>
      <input type="hidden" name="eventId" value={eventId} />
      <FormError />
      <Field name="impactStatement" label="What you did, and what came of it" hint="A few sentences, in English if you want them on the PDF of your record.">
        <Textarea rows={5} required minLength={20} maxLength={2000} defaultValue={defaults.impactStatement ?? ""} placeholder="Led the design team: produced the poster set, the stage backdrop and the certificates…" />
      </Field>
      <SkillPicker picked={defaults.skills ?? []} />
      <Field name="hours" label="Hours you put in" hint="Your best estimate. The ExCom confirms it." className="max-w-48">
        <Input type="number" min={1} max={500} required defaultValue={defaults.hours ?? ""} />
      </Field>
      <SubmitButton pendingText="Sending…">
        <Send /> Send feedback
      </SubmitButton>
    </ActionForm>
  );
}
