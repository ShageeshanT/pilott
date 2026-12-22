"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BadgeCheck, ChevronDown } from "lucide-react";
import { linkMemberNumber } from "@/actions/auth";
import { completeOnboarding } from "@/actions/profile";
import { AvatarUpload } from "@/components/features/avatar-upload";
import { SocialFields } from "@/components/features/social-fields";
import { ActionForm, FormError, useActionPending } from "@/components/ui/action-form";
import type { AvatarUser } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

type Values = {
  headline: string | null;
  degreeProgram: string | null;
  graduationYear: number | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  twitterUrl: string | null;
  instagramUrl: string | null;
  websiteUrl: string | null;
};

/**
 * The step right after signing up, on one screen: a photo, the IEEE member number (skipped when the
 * roster already matched their email) and a line about them. Everything is optional, and the links
 * stay folded away until someone wants them.
 */
export function WelcomeSteps({
  firstName,
  avatar,
  values,
  membership,
  savedNumber,
}: {
  firstName: string;
  avatar: AvatarUser;
  values: Values;
  membership: { number: string; paid: boolean } | null;
  savedNumber: string | null;
}) {
  const router = useRouter();
  // Shared with the main form, so a number typed without pressing Verify is still saved on Continue.
  const [memberNumber, setMemberNumber] = React.useState(savedNumber ?? "");

  return (
    <>
      <div className="flex items-center gap-4">
        <AvatarUpload user={avatar} size="xl" className="shrink-0 gap-0.5 low:[&>div]:hidden" />
        <div className="min-w-0">
          <h1 className="break-words text-[1.6rem] short:text-[1.4rem]">Welcome, {firstName}</h1>
          <p className="mt-1 text-[13px] text-ink-secondary">{membership ? "Your email is on the IEEE roster. The rest is optional." : "All of this is optional. You can change it later."}</p>
        </div>
      </div>

      {membership ? (
        <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] short:mt-3">
          <span className="inline-flex items-center gap-1.5 rounded-2xl bg-primary-soft px-2.5 py-1 text-[12px] font-medium text-primary-text">
            <BadgeCheck className="size-3.5" /> Verified member
          </span>
          <span className="text-[12px] text-ink-secondary">#{membership.number}</span>
          <span className={membership.paid ? "text-[12px] font-semibold text-success-dark" : "text-[12px] font-semibold text-warning-dark"}>{membership.paid ? "Paid" : "Payment due"}</span>
        </p>
      ) : (
        <ActionForm action={linkMemberNumber} className="mt-4 short:mt-2 low:mt-1" onSuccess={() => router.refresh()}>
          <Field name="memberNumber" label="IEEE member number" hint={<span className="low:hidden">On your IEEE card. We match it with the roster.</span>}>
            <div className="flex gap-2">
              <Input value={memberNumber} onChange={(e) => setMemberNumber(e.target.value.replace(/[^0-9a-z]/gi, "").slice(0, 20))} inputMode="numeric" placeholder="e.g. 12345678" />
              <SubmitButton variant="secondary" pendingText="Checking…" disabled={!memberNumber}>
                Verify
              </SubmitButton>
            </div>
          </Field>
        </ActionForm>
      )}

      <ActionForm action={completeOnboarding} className="mt-3 space-y-3 short:mt-2 short:space-y-2 low:grid low:grid-cols-2 low:gap-x-3 low:gap-y-2 low:space-y-0" silent>
        <FormError />
        {membership ? null : <input type="hidden" name="memberNumber" value={memberNumber} />}
        <Field name="headline" label="One line about you">
          <Input defaultValue={values.headline ?? ""} maxLength={120} placeholder="Software Engineering · Publicity team" />
        </Field>
        <div className="grid grid-cols-[1fr_6.5rem] gap-2.5">
          <Field name="degreeProgram" label="Programme">
            <Input defaultValue={values.degreeProgram ?? ""} placeholder="Software Engineering" />
          </Field>
          <Field name="graduationYear" label="Graduating">
            <Input defaultValue={values.graduationYear ?? ""} inputMode="numeric" placeholder="2028" maxLength={4} />
          </Field>
        </div>
        <details className="group low:open:col-span-2">
          <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-[13px] font-medium text-primary-text touch:min-h-11 [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-4 -rotate-90 transition-transform group-open:rotate-0" /> Add your links
          </summary>
          <div className="pb-1 pt-1.5">
            <SocialFields values={values} />
          </div>
        </details>
        <Buttons />
      </ActionForm>
    </>
  );
}

function Buttons() {
  const pending = useActionPending();
  return (
    <div className="flex items-center justify-between gap-3 pt-1 short:pt-0">
      <Button type="submit" name="skip" value="1" variant="ghost" size="sm" disabled={pending}>
        Skip for now
      </Button>
      <Button type="submit" variant="gradient" disabled={pending}>
        {pending ? "Saving…" : "Continue"} <ArrowRight />
      </Button>
    </div>
  );
}
