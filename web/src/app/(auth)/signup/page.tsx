import Link from "next/link";
import { redirect } from "next/navigation";
import { listBranches } from "@/data/branches";
import { getSessionUser } from "@/lib/auth";
import { homeFor } from "@/lib/routing";
import { SignUpForm } from "./signup-form";

export const metadata = { title: "Create account" };
// The branch list must be fresh on every request, not baked in at build time.
export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const me = await getSessionUser();
  if (me) redirect(me.emailVerifiedAt ? await homeFor(me) : "/verify-email");
  const branches = await listBranches();
  const only = branches.length === 1 ? branches[0] : null;
  return (
    <div>
      <div className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-primary-text">{only ? `Joining ${only.name}` : "Join your student branch"}</div>
      <h1 className="mt-1.5 text-[1.6rem]">Create your account</h1>
      <p className="mt-1 text-[13px] text-ink-secondary">Your name, IEEE email and a username. Your IEEE number comes next.</p>

      <SignUpForm branches={branches.map((b) => ({ id: b.id, name: b.name }))} />

      <p className="mt-5 text-[13px] text-ink-secondary">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary-text hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
