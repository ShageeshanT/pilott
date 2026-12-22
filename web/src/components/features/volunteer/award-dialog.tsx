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
import { awardPeriod, MONTHS } from "@/lib/constants";

export type AwardPerson = {
  id: string;
  label: string;
  /** What the certificate says when it cannot print their own name. */
  printsAs?: string;
};

/** The PDF only has English letters, so say what it will print before the award is given. */
export const certificateHint = (name: string) => `The certificate can only print English letters, so it will say "${name}". They can change their name or username in their profile.`;

/** The people of the branch as a select. */
export function PersonField({ people, label = "Person" }: { people: AwardPerson[]; label?: string }) {
  const [id, setId] = React.useState("");
  const printsAs = people.find((p) => p.id === id)?.printsAs;
  return (
    <Field name="userId" label={label} hint={printsAs ? certificateHint(printsAs) : undefined}>
      <Select required value={id} onChange={(e) => setId(e.target.value)}>
        <option value="" disabled>
          Choose a person
        </option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

/** Why someone gets an award. The same words go on the page and on the certificate. */
export function CitationField() {
  return (
    <Field name="caption" label="What it is for" hint="One or two sentences in English. They are printed on the certificate.">
      <Textarea rows={3} required minLength={10} maxLength={400} placeholder="Carried the whole registration desk and trained two first-years to run it next time." />
    </Field>
  );
}

type Props = { branchId: string; people: AwardPerson[]; /** Today on the calendar, 1-12. */ month: number; year: number; /** The calendar year the current branch year started in. */ branchYear: number; startMonth: number };

/** SB ExCom names a Volunteer of the Month (or any other award) with a line on what it is for. */
export function AwardDialog(props: Props) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Trophy /> Give an award
        </Button>
      </DialogTrigger>
      {open ? <AwardForm {...props} onClose={() => setOpen(false)} /> : null}
    </Dialog>
  );
}

function AwardForm({ branchId, people, month: thisMonth, year: thisYear, branchYear, startMonth, onClose }: Props & { onClose: () => void }) {
  const [month, setMonth] = React.useState(String(thisMonth));
  const [year, setYear] = React.useState(String(thisYear));
  const wholeYear = month === "";
  return (
    <DialogContent title="Give an award" description="It shows here and on the person's volunteering record.">
      <ActionForm action={giveAward} className="space-y-4" onSuccess={onClose}>
        <input type="hidden" name="branchId" value={branchId} />
        <FormError />
        <PersonField people={people} />
        <Field name="title" label="Award">
          <Input defaultValue="Volunteer of the Month" required minLength={3} maxLength={80} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field name="periodMonth" label="Month">
            <Select
              value={month}
              onChange={(e) => {
                // A branch year and a calendar year start at different times, so the year follows the choice.
                if (e.target.value === "") setYear(String(branchYear));
                else if (wholeYear) setYear(String(thisYear));
                setMonth(e.target.value);
              }}
            >
              <option value="">Whole year</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </Select>
          </Field>
          <Field name="periodYear" label="Year" hint={wholeYear && startMonth !== 1 && /^\d{4}$/.test(year) ? `For ${awardPeriod(null, Number(year), startMonth)}` : undefined}>
            <Input type="number" inputMode="numeric" min={2000} max={2100} value={year} onChange={(e) => setYear(e.target.value)} required />
          </Field>
        </div>
        <CitationField />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <SubmitButton pendingText="Saving…">Give award</SubmitButton>
        </DialogFooter>
      </ActionForm>
    </DialogContent>
  );
}
