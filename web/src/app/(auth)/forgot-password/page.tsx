import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requestPasswordReset } from "@/actions/auth";
import { InboxForm } from "@/components/auth/inbox-form";
import { FormError } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { amplifyAuthEnabled } from "@/lib/auth-mode";

export const metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage() {
  // Decided per visit: built as a fixed page, it would keep whatever login the build machine had.
  await connection();
  if (!amplifyAuthEnabled()) redirect("/login");
  return (
    <div>
      <InboxForm
        action={requestPasswordReset}
        className="mt-6 space-y-3.5"
        intro={
          <>
            <h1 className="text-[1.75rem]">Forgot your password?</h1>
            <p className="mt-1.5 text-[13.5px] text-ink-secondary">Type your email and we&apos;ll send a link to set a new one.</p>
          </>
        }
      >
        <FormError />
        <Field name="email" label="Email">
          <Input type="email" autoComplete="email" placeholder="you@my.sliit.lk" required autoFocus />
        </Field>
        <SubmitButton className="w-full" variant="gradient" size="xl" pendingText="Sending…">
          Email me a link
        </SubmitButton>
      </InboxForm>
      <p className="mt-5 text-center text-[13.5px] text-ink-secondary">
        <Link href="/login" className="inline-flex items-center font-semibold text-primary-text underline-offset-4 hover:underline touch:min-h-11">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
