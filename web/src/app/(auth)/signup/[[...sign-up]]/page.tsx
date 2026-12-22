import { redirect } from "next/navigation";
import { listBranches } from "@/data/branches";
import { ClerkGoogleButton, ClerkSignUpSteps } from "@/components/auth/clerk-lazy";
import { GoogleLink } from "@/components/auth/google-link";
import { GoogleProblem } from "@/components/auth/google-problem";
import { getSessionUser } from "@/lib/auth";
import { amplifyAuthEnabled, googleSignIn } from "@/lib/auth-mode";
import { emailCodesEnabled } from "@/lib/email-code";
import { homeFor } from "@/lib/routing";
import { SignUpChoice } from "../signup-choice";
import { SignUpForm } from "../signup-form";

export const metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default async function SignupPage({ params, searchParams }: PageProps<"/signup/[[...sign-up]]">) {
  const [{ "sign-up": step }, sp] = await Promise.all([params, searchParams]);
  const google = googleSignIn();
  // /signup/<step>: a detail Clerk still needs after Google (drawn by Clerk itself).
  if (step?.length) {
    if (google !== "clerk") redirect("/signup");
    return <ClerkSignUpSteps />;
  }

  const me = await getSessionUser();
  if (me) redirect(me.emailVerifiedAt ? await homeFor(me) : "/verify-email");
  const branches = await listBranches();
  const form = <SignUpForm branches={branches.map((b) => ({ id: b.id, name: b.name }))} confirm={amplifyAuthEnabled() ? "link" : emailCodesEnabled() ? "code" : null} />;
  return (
    <div className="animate-fade-in">
      <h1 className="text-[1.75rem] short:text-[1.4rem] low:sr-only [@media(max-height:566px)]:max-lg:sr-only">Create your account</h1>

      {google ? (
        <>
          <GoogleProblem code={sp.google} />
          <SignUpChoice google={google === "clerk" ? <ClerkGoogleButton mode="sign-up" next="/" /> : <GoogleLink from="signup" next="/" />}>{form}</SignUpChoice>
        </>
      ) : (
        form
      )}
    </div>
  );
}
