import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { signIn } from "@/actions/auth";
import { ClerkGoogleButton, ClerkSignInSteps } from "@/components/auth/clerk-lazy";
import { GoogleLink } from "@/components/auth/google-link";
import { OrDivider } from "@/components/auth/google-mark";
import { GoogleProblem } from "@/components/auth/google-problem";
import { InboxForm } from "@/components/auth/inbox-form";
import { FormError } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { getSessionUser } from "@/lib/auth";
import { amplifyAuthEnabled, googleSignIn } from "@/lib/auth-mode";
import { homeFor } from "@/lib/routing";
import { safeNext } from "@/lib/safe-next";
import { cn } from "@/lib/utils";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ params, searchParams }: PageProps<"/login/[[...sign-in]]">) {
  const [{ "sign-in": step }, sp] = await Promise.all([params, searchParams]);
  const google = googleSignIn();
  // /login/<step>: an extra step of a Google sign-in (second factor and the like), drawn by Clerk.
  if (step?.length) {
    if (google !== "clerk") redirect("/login");
    return <ClerkSignInSteps />;
  }

  const next = typeof sp.next === "string" ? sp.next : "";
  const me = await getSessionUser();
  if (me && !me.emailVerifiedAt) redirect("/verify-email");
  if (me) redirect(safeNext(next, await homeFor(me)));
  return (
    <div className="animate-fade-in">
      <h1 className="text-[1.75rem] short:text-[1.4rem] low:sr-only">Welcome back</h1>

      {google ? (
        <>
          <GoogleProblem code={sp.google} />
          <div className="mt-5 short:mt-3">
            {google === "clerk" ? <ClerkGoogleButton mode="sign-in" next={safeNext(next, "/")} /> : <GoogleLink from="login" next={safeNext(next, "/")} />}
            <OrDivider />
          </div>
        </>
      ) : null}

      {sp.reset === "1" ? (
        <p className="mt-5 flex items-start gap-2 rounded-2xl bg-success-soft px-4 py-3 text-[13.5px] text-success-dark">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          Your new password is saved. Sign in with it.
        </p>
      ) : null}

      <InboxForm action={signIn} joining className={cn("space-y-3.5 short:space-y-2.5 low:grid low:grid-cols-2 low:gap-x-3 low:gap-y-2 low:space-y-0", !google && "mt-4 short:mt-2.5")}>
        <input type="hidden" name="next" value={safeNext(next, "")} />
        <FormError />
        <Field name="email" label="Email">
          <Input type="email" autoComplete="email" placeholder="you@my.sliit.lk" required autoFocus={!google} />
        </Field>
        <Field name="password" label="Password">
          <PasswordInput autoComplete="current-password" placeholder="••••••••" required />
        </Field>
        {amplifyAuthEnabled() ? (
          <div className="-mt-1.5 text-right low:order-last low:col-span-2 low:mt-0">
            <Link href="/forgot-password" className="inline-flex text-[13px] font-medium text-primary-text underline-offset-4 hover:underline touch:min-h-11 touch:items-center">
              Forgot password?
            </Link>
          </div>
        ) : null}
        <SubmitButton className="w-full low:col-span-2" variant="gradient" size="xl" pendingText="Signing in…">
          Sign in <ArrowRight />
        </SubmitButton>
      </InboxForm>
    </div>
  );
}
