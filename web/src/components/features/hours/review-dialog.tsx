"use client";

import * as React from "react";
import { BadgeCheck } from "lucide-react";
import { verifySeenFeedback } from "@/actions/hours";
import type { HoursRow } from "@/data/hours";
import { ActionForm, FormError, useFieldError } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { LEADERSHIP_POLL_LABELS } from "@/lib/constants";
import { fullName } from "@/lib/utils";
import { HoursField } from "./hours-field";

/** The longer way to verify one person: correct the hours, write a recommendation, and rate the work for the ExCom. */
export function ReviewDialog({ branchId, row, onClose }: { branchId: string; row: HoursRow; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="lg" title={`Review ${fullName(row.person)}'s feedback`} description={[row.event.title, row.role].filter(Boolean).join(" · ")}>
        <div className="mb-4 rounded-2xl bg-raised/70 p-4">
          <p className="kicker">In their words</p>
          <p className="mt-1 whitespace-pre-line break-words text-[13px] text-ink-secondary">{row.impactStatement}</p>
          <SkillList skills={row.skills} />
        </div>
        <ActionForm action={verifySeenFeedback} className="space-y-4" onSuccess={onClose}>
          <input type="hidden" name="branchId" value={branchId} />
          <input type="hidden" name="seen" value={`${row.id}:${row.stamp}`} />
          <FormError />
          <HoursField wrote={row.hours} />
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
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton pendingText="Verifying…">
              <BadgeCheck /> Save and verify
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

export function SkillList({ skills }: { skills: string[] }) {
  if (!skills.length) return null;
  return (
    <div className="mt-2.5 flex flex-wrap gap-1">
      {skills.map((s) => (
        <Badge key={s} color="cyan" size="xs">
          {s}
        </Badge>
      ))}
    </div>
  );
}

function RatingField() {
  const error = useFieldError("performanceRating");
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] font-medium text-ink-secondary">Performance</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            className="relative flex h-10 cursor-pointer items-center justify-center rounded-xl bg-raised text-[13px] font-medium text-ink-secondary ring-1 ring-transparent transition-colors duration-200 hover:text-ink has-[:checked]:bg-primary-bg has-[:checked]:text-primary-text has-[:checked]:ring-primary-ring has-[:focus-visible]:ring-primary"
          >
            <input type="radio" name="performanceRating" value={n} required className="sr-only" />
            {n}
          </label>
        ))}
      </div>
      {error ? <p className="mt-1 text-[11.5px] font-medium text-danger-dark">{error}</p> : <p className="mt-1.5 text-[12px] text-ink-muted">1 is poor, 5 is outstanding.</p>}
    </fieldset>
  );
}
