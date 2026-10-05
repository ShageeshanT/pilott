import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { signIn } from "@/actions/auth";
import { ClerkSignInSteps } from "@/components/auth/clerk-steps";
import { GoogleButton, OrDivider } from "@/components/auth/google-button";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { getSessionUser } from "@/lib/auth";
import { clerkEnabled } from "@/lib/auth-mode";
import { homeFor } from "@/lib/routing";
import { safeNext } from "@/lib/safe-next";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ params, searchParams }: PageProps<"/login/[[...sign-in]]">) {
  const [{ "sign-in": step }, sp] = await Promise.all([params, searchParams]);
  const clerk = clerkEnabled();
  // /login/<step>: an extra step of a Google sign-in (second factor and the like), drawn by Clerk.
  if (step?.length) {
    if (!clerk) redirect("/login");
    return <ClerkSignInSteps />;
  }

  const next = typeof sp.next === "string" ? sp.next : "";
  const me = await getSessionUser();
  if (me && !me.emailVerifiedAt) redirect("/verify-email");
  if (me) redirect(safeNext(next, await homeFor(me)));
  return (
    <div>
      <div className="eyebrow">Welcome back</div>
      <h1 className="mt-1 text-[1.75rem]">Sign in</h1>
      <p className="mt-1.5 text-[13.5px] text-ink-secondary">The SLIIT student branch workspace.</p>

      {clerk ? (
        <div className="mt-6">
          <GoogleButton mode="sign-in" next={safeNext(next, "/")} />
          <OrDivider />
        </div>
      ) : null}

      <ActionForm action={signIn} className={clerk ? "space-y-3.5" : "mt-6 space-y-3.5"} silent>
        <input type="hidden" name="next" value={safeNext(next, "")} />
        <FormError />
        <Field name="email" label="Email">
          <Input type="email" autoComplete="email" placeholder="you@my.sliit.lk" required autoFocus={!clerk} />
        </Field>
        <Field name="password" label="Password">
          <PasswordInput autoComplete="current-password" placeholder="••••••••" required />
        </Field>
        <SubmitButton className="w-full" variant="gradient" size="xl" pendingText="Signing in…">
          Sign in <ArrowRight />
        </SubmitButton>
      </ActionForm>

      <p className="mt-5 text-center text-[13.5px] text-ink-secondary">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-primary-text underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
