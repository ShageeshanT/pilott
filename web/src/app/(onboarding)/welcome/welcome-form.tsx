"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BadgeCheck } from "lucide-react";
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

const card = "rounded-[var(--radius-card)] border border-line bg-surface p-4";

/**
 * The step right after the email is confirmed: the IEEE member number first (skipped when the
 * roster already matched their email), then a photo and handles. Everything is optional.
 */
export function WelcomeSteps({
  avatar,
  values,
  membership,
  savedNumber,
}: {
  avatar: AvatarUser;
  values: Values;
  membership: { number: string; paid: boolean } | null;
  savedNumber: string | null;
}) {
  const router = useRouter();
  // Shared with the main form, so a number typed without pressing Verify is still saved on Continue.
  const [memberNumber, setMemberNumber] = React.useState(savedNumber ?? "");

  return (
    <div className="space-y-3">
      <section className={card}>
        <h2 className="text-[1.25rem]">IEEE membership</h2>
        {membership ? (
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-primary-ring/70 bg-primary-soft px-2.5 py-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.06em] text-primary-text">
              <BadgeCheck className="size-3.5" /> Verified member
            </span>
            <span className="font-mono text-[12px] text-ink-secondary">#{membership.number}</span>
            <span className={membership.paid ? "text-[12px] font-semibold text-success-dark" : "text-[12px] font-semibold text-warning-dark"}>{membership.paid ? "Paid" : "Payment due"}</span>
          </p>
        ) : (
          <ActionForm action={linkMemberNumber} className="mt-2 flex items-start gap-2" onSuccess={() => router.refresh()}>
            <Field name="memberNumber" label="IEEE member number" hideLabel hint="It's on your IEEE card and in your IEEE account. We match it with the branch roster." className="flex-1">
              <Input value={memberNumber} onChange={(e) => setMemberNumber(e.target.value.replace(/[^0-9a-z]/gi, "").slice(0, 20))} inputMode="numeric" placeholder="Member number, e.g. 100804391" autoFocus />
            </Field>
            <SubmitButton variant="secondary" pendingText="Checking…" disabled={!memberNumber}>
              Verify
            </SubmitButton>
          </ActionForm>
        )}
      </section>

      <section className={card}>
        <div className="flex items-start gap-4">
          <AvatarUpload user={avatar} size="xl" />
          <div className="min-w-0 pt-2">
            <h2 className="text-[1.25rem]">Your profile</h2>
            <p className="text-[12.5px] text-ink-secondary">A photo and your handles help people in the branch find you.</p>
          </div>
        </div>
        <ActionForm action={completeOnboarding} className="mt-3 space-y-3" silent>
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
          <div>
            <div className="mb-1.5 text-[12px] font-semibold">Your handles</div>
            <SocialFields values={values} />
          </div>
          <Buttons />
        </ActionForm>
      </section>
    </div>
  );
}

function Buttons() {
  const pending = useActionPending();
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
      <Button type="submit" name="skip" value="1" variant="ghost" size="sm" disabled={pending}>
        Skip for now
      </Button>
      <Button type="submit" variant="gradient" disabled={pending}>
        {pending ? "Saving…" : "Continue"} <ArrowRight />
      </Button>
    </div>
  );
}
