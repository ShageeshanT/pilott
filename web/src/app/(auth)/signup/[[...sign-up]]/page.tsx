import Link from "next/link";
import { redirect } from "next/navigation";
import { listBranches } from "@/data/branches";
import { ClerkSignUpSteps } from "@/components/auth/clerk-steps";
import { GoogleButton, OrDivider } from "@/components/auth/google-button";
import { getSessionUser } from "@/lib/auth";
import { clerkEnabled } from "@/lib/auth-mode";
import { emailCodesEnabled } from "@/lib/email-code";
import { homeFor } from "@/lib/routing";
import { SignUpForm } from "../signup-form";

export const metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default async function SignupPage({ params }: PageProps<"/signup/[[...sign-up]]">) {
  const { "sign-up": step } = await params;
  const clerk = clerkEnabled();
  // /signup/<step>: a detail Clerk still needs after Google (drawn by Clerk itself).
  if (step?.length) {
    if (!clerk) redirect("/signup");
    return <ClerkSignUpSteps />;
  }

  const me = await getSessionUser();
  if (me) redirect(me.emailVerifiedAt ? await homeFor(me) : "/verify-email");
  const branches = await listBranches();
  const only = branches.length === 1 ? branches[0] : null;
  return (
    <div>
      <div className="eyebrow">{only ? `Joining ${only.name}` : "Join your student branch"}</div>
      <h1 className="mt-1 text-[1.75rem]">Create your account</h1>
      <p className="mt-1.5 text-[13.5px] text-ink-secondary">Your IEEE number comes next.</p>

      {clerk ? (
        <div className="mt-6">
          <GoogleButton mode="sign-up" next="/" />
          <OrDivider label="or sign up with email" />
        </div>
      ) : null}
      <SignUpForm branches={branches.map((b) => ({ id: b.id, name: b.name }))} emailCodes={emailCodesEnabled()} flush={clerk} />

      <p className="mt-5 text-center text-[13.5px] text-ink-secondary">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary-text underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
