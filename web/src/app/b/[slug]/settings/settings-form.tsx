"use client";

import * as React from "react";
import { updateBranch } from "@/actions/owner";
import type { StudentBranch } from "@/db/schema";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { StaysOpen } from "@/components/ui/as-opened";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { MONTHS } from "@/lib/constants";
import { branchValues } from "@/lib/form-values";

/** The branch's address. Changing it breaks every link already shared, so that takes a second yes. */
function SlugField({ slug }: { slug: string }) {
  const [value, setValue] = React.useState(slug);
  return (
    <div>
      <Field name="slug" label="Address" hint="The part after /b/. Every link to the branch has it.">
        <Input value={value} onChange={(e) => setValue(e.target.value)} pattern="[a-z0-9\-]+" required />
      </Field>
      {value.trim() !== slug ? (
        <label className="mt-2 flex min-h-7 cursor-pointer items-start gap-2.5 rounded-xl bg-warning-soft px-3 py-2 text-[12.5px] text-warning-dark touch:min-h-11">
          <Checkbox name="slugSure" required className="mt-0.5" />
          Links people already have, like events shared in a group chat, stop working. Change it anyway.
        </label>
      ) : null}
    </div>
  );
}

export function BranchSettingsForm({ branch }: { branch: StudentBranch }) {
  return (
    <Card>
      <ActionForm action={updateBranch}>
        <input type="hidden" name="branchId" value={branch.id} />
        <CardHeader title="Branch profile" />
        <CardContent className="pt-0">
          <FormError className="mb-4" />
          <StaysOpen values={branchValues(branch)} className="space-y-4">
            <Field name="name" label="Branch name">
              <Input defaultValue={branch.name} required />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="university" label="University">
                <Input defaultValue={branch.university ?? ""} />
              </Field>
              <SlugField key={branch.slug} slug={branch.slug} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="ieeeCode" label="IEEE student branch code" optional hint="Roster rows with this code attach to the branch.">
                <Input defaultValue={branch.ieeeCode ?? ""} placeholder="STB10361" />
              </Field>
              <Field name="registryMatch" label="Roster name aliases" optional hint="Comma-separated names matched against the roster's school column.">
                <Input defaultValue={branch.registryMatch ?? ""} placeholder="Sri Lanka Institute of Information Technology, SLIIT" />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="websiteUrl" label="Website" optional>
                <Input type="url" defaultValue={branch.websiteUrl ?? ""} />
              </Field>
              <Field name="logoUrl" label="Logo URL" optional>
                <Input type="url" defaultValue={branch.logoUrl ?? ""} />
              </Field>
            </div>
            <Field name="description" label="Description" optional>
              <Textarea defaultValue={branch.description ?? ""} rows={3} />
            </Field>
            <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
              <Field name="hoursGoal" label="Hours goal for a year" hint="What a volunteer aims for. Half of it earns Gold, all of it Premier.">
                <Input type="number" inputMode="numeric" min={1} max={1000} defaultValue={branch.hoursGoal} required />
              </Field>
              <Field name="maxActiveEvents" label="Events at once" hint="How many a volunteer can join at the same time. 0 means no limit.">
                <Input type="number" inputMode="numeric" min={0} max={50} defaultValue={branch.maxActiveEvents} required />
              </Field>
              <Field name="yearStartMonth" label="Year starts in" hint="Hours and reports are counted from this month.">
                <Select defaultValue={String(branch.yearStartMonth)}>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </StaysOpen>
        </CardContent>
        <CardFooter>
          <SubmitButton pendingText="Saving…">Save settings</SubmitButton>
        </CardFooter>
      </ActionForm>
    </Card>
  );
}
