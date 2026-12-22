"use client";

import * as React from "react";
import { decideNomination, nominate, withdrawNomination } from "@/actions/nominations";
import { type AwardPerson, certificateHint, CitationField, PersonField } from "@/components/features/volunteer/award-dialog";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

/** Anyone in the branch puts a name forward for one award. */
export function NominateDialog({ branchId, category, title, yearLabel, people }: { branchId: string; category: string; title: string; yearLabel: string; people: AwardPerson[] }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm" aria-label={`Nominate someone for ${title}`}>
          Nominate
        </Button>
      </DialogTrigger>
      <DialogContent title={title} description={`Your nomination for ${yearLabel}. Only the SB ExCom sees it.`}>
        <ActionForm key={String(open)} action={nominate} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="branchId" value={branchId} />
          <input type="hidden" name="category" value={category} />
          <FormError />
          <PersonField people={people} label="Who deserves it?" />
          <Field name="reason" label="Why?" hint="What did they do? A sentence or two is enough.">
            <Textarea rows={4} required minLength={20} maxLength={800} />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Sending…">Send nomination</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

export function WithdrawButton({ nominationId, name }: { nominationId: string; name: string }) {
  return (
    <ConfirmButton action={withdrawNomination} payload={{ nominationId }} confirm={`Withdraw your nomination of ${name}?`} variant="ghost" size="sm">
      Withdraw
    </ConfirmButton>
  );
}

const decide = (fd: FormData) => decideNomination(null, fd);

/** SB ExCom: give the award to this person, or set every nomination of them for it aside. */
export function DecideButtons({ nominationId, name, title, printsAs }: { nominationId: string; name: string; title: string; printsAs?: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="flex flex-wrap gap-1.5">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size="sm" aria-label={`Give ${title} to ${name}`}>
            Give the award
          </Button>
        </DialogTrigger>
        <DialogContent title={`${title}: ${name}`} description="Everyone sees this award. The other nominations for it are set aside.">
          <ActionForm key={String(open)} action={decideNomination} className="space-y-4" onSuccess={() => setOpen(false)}>
            <input type="hidden" name="nominationId" value={nominationId} />
            <input type="hidden" name="answer" value="award" />
            <FormError />
            {printsAs ? <p className="text-[13px] text-ink-secondary">{certificateHint(printsAs)}</p> : null}
            <CitationField />
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <SubmitButton pendingText="Saving…">Give the award</SubmitButton>
            </DialogFooter>
          </ActionForm>
        </DialogContent>
      </Dialog>
      <ConfirmButton action={decide} payload={{ nominationId, answer: "decline" }} confirm={`Set aside the nomination of ${name} for ${title}?`} variant="ghost" size="sm" aria-label={`Decline ${name} for ${title}`}>
        Decline
      </ConfirmButton>
    </div>
  );
}
