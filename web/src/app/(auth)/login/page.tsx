import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { signIn } from "@/actions/auth";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { getSessionUser } from "@/lib/auth";
import { homeFor } from "@/lib/routing";

export const metadata = { title: "Sign in" };

export default async function LoginPage(props: PageProps<"/login">) {
  const sp = await props.searchParams;
  const next = typeof sp.next === "string" ? sp.next : "";
  const me = await getSessionUser();
  if (me && !me.emailVerifiedAt) redirect("/verify-email");
  if (me) redirect(next.startsWith("/") && !next.startsWith("//") ? next : await homeFor(me));
  return (
    <div>
      <div className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-primary-text">Welcome back</div>
      <h1 className="mt-1.5 text-[1.6rem]">Sign in</h1>
      <p className="mt-1 text-[13px] text-ink-secondary">The SLIIT student branch workspace.</p>

      <ActionForm action={signIn} className="mt-5 space-y-3" silent keepValues>
        <input type="hidden" name="next" value={next} />
        <FormError />
        <Field name="email" label="Email">
          <Input type="email" autoComplete="email" placeholder="you@my.sliit.lk" required autoFocus />
        </Field>
        <Field name="password" label="Password">
          <PasswordInput autoComplete="current-password" placeholder="••••••••" required />
        </Field>
        <SubmitButton className="w-full" variant="gradient" size="lg" pendingText="Signing in…">
          Sign in <ArrowRight />
        </SubmitButton>
      </ActionForm>

      <p className="mt-5 text-[13px] text-ink-secondary">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-primary-text hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
