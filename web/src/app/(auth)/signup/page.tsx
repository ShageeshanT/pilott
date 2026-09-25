import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BadgeCheck, ChevronDown } from "lucide-react";
import { signUp } from "@/actions/auth";
import { listBranches } from "@/data/branches";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { getCurrentUser } from "@/lib/auth";
import { homeFor } from "@/lib/routing";

export const metadata = { title: "Create account" };
// The branch list must be fresh on every request, not baked in at build time.
export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const me = await getCurrentUser();
  if (me) redirect(await homeFor(me));
  const branches = await listBranches();
  const only = branches.length === 1 ? branches[0] : null;
  return (
    <div>
      <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary-text">{only ? `Joining ${only.name}` : "Join your student branch"}</div>
      <h1 className="mt-2 text-[1.75rem]">Create your account</h1>
      <p className="mt-1 text-sm text-ink-secondary">Use the email on your IEEE account and you are verified automatically.</p>

      <ActionForm action={signUp} className="mt-6 space-y-3.5" silent>
        <FormError />
        <div className="grid grid-cols-2 gap-3">
          <Field name="firstName" label="First name">
            <Input autoComplete="given-name" required autoFocus />
          </Field>
          <Field name="lastName" label="Last name">
            <Input autoComplete="family-name" required />
          </Field>
        </div>
        <Field name="email" label="Email">
          <Input type="email" autoComplete="email" placeholder="the address on your IEEE account" required />
        </Field>
        <Field name="password" label="Password" hint="At least 8 characters.">
          <PasswordInput autoComplete="new-password" required minLength={8} />
        </Field>
        {only ? (
          <input type="hidden" name="branchId" value={only.id} />
        ) : (
          <Field name="branchId" label="Student branch">
            <Select required defaultValue="">
              <option value="" disabled>
                {branches.length ? "Choose your student branch" : "No branches registered yet"}
              </option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <details className="group rounded-[var(--radius-control)] border border-line bg-canvas/60 open:bg-surface">
          <summary className="flex cursor-pointer select-none items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-medium text-ink-secondary marker:content-none [&::-webkit-details-marker]:hidden">
            My IEEE account uses a different email
            <ChevronDown className="size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="px-3.5 pb-3.5">
            <Field name="memberNumber" label="IEEE member number" hint="We match the number to the roster instead of the email.">
              <Input inputMode="numeric" placeholder="e.g. 100804391" />
            </Field>
          </div>
        </details>
        <SubmitButton className="mt-1 w-full" variant="gradient" size="lg" pendingText="Creating account…" disabled={!branches.length}>
          Create account <ArrowRight />
        </SubmitButton>
        <p className="flex items-start gap-2 text-xs text-ink-muted">
          <BadgeCheck className="mt-0.5 size-3.5 shrink-0 text-brand-blue" />
          Members on the IEEE roster get the verified check straight away. Paid members also get the ring on their photo.
        </p>
      </ActionForm>

      <p className="mt-6 text-sm text-ink-secondary">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary-text hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
