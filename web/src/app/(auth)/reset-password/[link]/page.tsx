import { redirect } from "next/navigation";
import { choosePassword } from "@/actions/auth";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { getDb } from "@/db/client";
import { emailOfLink } from "@/lib/amplify-auth";
import { amplifyAuthEnabled } from "@/lib/auth-mode";

// The address holds a one-time token, so it must not travel on to other sites or into a search index.
export const metadata = { title: "Choose your password", referrer: "no-referrer", robots: { index: false } };

/** Where the emailed link lands, for a first password and for a forgotten one. */
export default async function ChoosePasswordPage({ params, searchParams }: PageProps<"/reset-password/[link]">) {
  if (!amplifyAuthEnabled()) redirect("/login");
  const [{ link }, { token }] = await Promise.all([params, searchParams]);
  const email = typeof token === "string" && token ? await emailOfLink(await getDb(), link) : null;
  if (!email) {
    return (
      <div>
        <h1 className="text-[1.75rem]">That link doesn&apos;t work</h1>
        <p className="mt-1.5 text-[13.5px] text-ink-secondary">It has expired or was already used. A link works once, for 3 hours.</p>
        <ButtonLink href="/forgot-password" size="xl" className="mt-6 w-full">
          Send me a new one
        </ButtonLink>
      </div>
    );
  }
  return (
    <div>
      <h1 className="text-[1.75rem]">Choose your password</h1>
      <p className="mt-1.5 text-[13.5px] text-ink-secondary">
        For <span className="font-medium wrap-anywhere text-ink">{email}</span>. You&apos;ll be signed in here and signed out everywhere else.
      </p>
      <ActionForm action={choosePassword} className="mt-6 space-y-3.5" silent>
        <input type="hidden" name="link" value={link} />
        <input type="hidden" name="token" value={token} />
        {/* Tells password managers which account this password belongs to. */}
        <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
        <FormError />
        <Field name="password" label="New password" hint="At least 8 characters.">
          <PasswordInput autoComplete="new-password" minLength={8} maxLength={100} required autoFocus />
        </Field>
        <SubmitButton className="w-full" variant="gradient" size="xl" pendingText="Saving…">
          Save and sign in
        </SubmitButton>
      </ActionForm>
    </div>
  );
}
