import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { signIn } from "@/actions/auth";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { getCurrentUser } from "@/lib/auth";
import { homeFor } from "@/lib/routing";

export const metadata = { title: "Sign in" };

export default async function LoginPage(props: PageProps<"/login">) {
  const sp = await props.searchParams;
  const next = typeof sp.next === "string" ? sp.next : "";
  const me = await getCurrentUser();
  if (me) redirect(next.startsWith("/") && !next.startsWith("//") ? next : await homeFor(me));
  return (
    <div>
      <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary-text">Welcome back</div>
      <h1 className="mt-2 text-[1.75rem]">Sign in</h1>
      <p className="mt-1 text-sm text-ink-secondary">The SLIIT student branch workspace.</p>

      <ActionForm action={signIn} className="mt-6 space-y-4" silent>
        <input type="hidden" name="next" value={next} />
        <FormError />
        <Field name="email" label="Email">
          <Input type="email" autoComplete="email" placeholder="you@my.sliit.lk" required autoFocus />
        </Field>
        <Field name="password" label="Password">
          <PasswordInput autoComplete="current-password" placeholder="••••••••" required />
        </Field>
        <SubmitButton className="mt-1 w-full" variant="gradient" size="lg" pendingText="Signing in…">
          Sign in <ArrowRight />
        </SubmitButton>
      </ActionForm>

      <p className="mt-6 text-sm text-ink-secondary">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-primary-text hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
