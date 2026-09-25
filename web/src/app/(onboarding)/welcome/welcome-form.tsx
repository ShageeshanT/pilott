"use client";

import { ArrowRight } from "lucide-react";
import { useFormStatus } from "react-dom";
import { completeOnboarding } from "@/actions/profile";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SocialFields } from "@/components/features/social-fields";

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

export function WelcomeForm({ user }: { user: Values }) {
  return (
    <ActionForm action={completeOnboarding} className="mt-5 space-y-4" silent>
      <FormError />
      <Field name="headline" label="One line about you" optional>
        <Input defaultValue={user.headline ?? ""} maxLength={120} placeholder="Software Engineering · Publicity team" />
      </Field>
      <div className="grid grid-cols-[1fr_7.5rem] gap-3">
        <Field name="degreeProgram" label="Programme" optional>
          <Input defaultValue={user.degreeProgram ?? ""} placeholder="Software Engineering" />
        </Field>
        <Field name="graduationYear" label="Graduating" optional>
          <Input defaultValue={user.graduationYear ?? ""} inputMode="numeric" placeholder="2028" maxLength={4} />
        </Field>
      </div>
      <div>
        <div className="mb-2 text-[12.5px] font-semibold">Your handles</div>
        <SocialFields values={user} />
      </div>
      <Buttons />
    </ActionForm>
  );
}

function Buttons() {
  const { pending } = useFormStatus();
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
      <Button type="submit" name="skip" value="1" variant="ghost" disabled={pending}>
        Skip for now
      </Button>
      <Button type="submit" variant="gradient" disabled={pending}>
        {pending ? "Saving…" : "Continue"} <ArrowRight />
      </Button>
    </div>
  );
}
