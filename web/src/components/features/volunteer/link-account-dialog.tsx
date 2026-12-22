"use client";

import * as React from "react";
import { Link2 } from "lucide-react";
import { linkToAccount } from "@/actions/past-volunteers";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { fullName, nameAndHandle, pluralize } from "@/lib/utils";
import { sameName } from "@/lib/volunteer-form";
import type { InvitePerson } from "./event-dialogs";

/** The SB ExCom picks the account of someone who signed up with another email than the one on the form. */
export function LinkAccountDialog({ volunteer, people }: { volunteer: { id: string; name: string; events: number; /** What they wrote on the form, to recognise them by. */ wrote: string[] }; people: InvitePerson[] }) {
  const [open, setOpen] = React.useState(false);
  const option = (p: InvitePerson) => (
    <option key={p.id} value={p.id}>
      {nameAndHandle(p)}
    </option>
  );
  const alike = open ? people.filter((p) => sameName(fullName(p), volunteer.name)) : [];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {/* Short on a phone, so it fits beside the name. */}
        <Button variant="outline" size="xs" aria-label={`Link ${volunteer.name} to an account`}>
          <Link2 /> Link<span className="max-sm:hidden">to account</span>
        </Button>
      </DialogTrigger>
      <DialogContent title={`Link ${volunteer.name}`} description="For someone who signed up with another email than the one on the form.">
        <ActionForm key={String(open)} action={linkToAccount} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="volunteerId" value={volunteer.id} />
          <FormError />
          {volunteer.wrote.length ? (
            <div className="rounded-2xl bg-raised/70 p-4">
              <p className="kicker">On the form</p>
              {volunteer.wrote.map((w) => (
                <p key={w} className="mt-1 break-all text-[13px] text-ink-secondary">
                  {w}
                </p>
              ))}
            </div>
          ) : null}
          <Field name="userId" label="Their account" hint={`Be sure it is them. ${pluralize(volunteer.events, "event goes", "events go")} on this person's record.`}>
            <Select required defaultValue="">
              <option value="" disabled>
                Choose a person
              </option>
              {alike.length ? (
                <>
                  <optgroup label="Same name">{alike.map(option)}</optgroup>
                  <optgroup label="Everyone else">{people.filter((p) => !alike.includes(p)).map(option)}</optgroup>
                </>
              ) : (
                people.map(option)
              )}
            </Select>
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Linking…">
              <Link2 /> Link
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
