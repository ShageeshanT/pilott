"use client";

import * as React from "react";
import { Trophy } from "lucide-react";
import { giveAward } from "@/actions/volunteering";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { MONTHS } from "@/lib/constants";
import { fullName } from "@/lib/utils";

type Person = { id: string; firstName: string; lastName: string; email: string };

/** SB ExCom names a Volunteer of the Month (or any other award) with a line on what it is for. */
export function AwardDialog({ branchId, people, month, year }: { branchId: string; people: Person[]; month: number; year: number }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Trophy /> Give an award
        </Button>
      </DialogTrigger>
      <DialogContent title="Give an award" description="It shows here and on the person's volunteering record.">
        <ActionForm key={String(open)} action={giveAward} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="branchId" value={branchId} />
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
          <Field name="title" label="Award">
            <Input defaultValue="Volunteer of the Month" required minLength={3} maxLength={80} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field name="periodMonth" label="Month">
              <Select defaultValue={String(month)}>
                <option value="">Whole year</option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </Select>
            </Field>
            <Field name="periodYear" label="Year">
              <Input type="number" min={2000} max={2100} defaultValue={year} required />
            </Field>
          </div>
          <Field name="caption" label="What it is for" hint="One or two sentences, shown under their name.">
            <Textarea rows={3} required minLength={10} maxLength={400} placeholder="Carried the whole registration desk for the orientation and trained two first-years to run it next time." />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Saving…">
              <Trophy /> Give award
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
