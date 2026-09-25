import { redirect } from "next/navigation";
import { startOver } from "@/actions/auth";
import { getDb } from "@/db/client";
import { getSessionUser } from "@/lib/auth";
import { codeStatus, devCodeFor, RESEND_COOLDOWN_SECONDS } from "@/lib/email-code";
import { homeFor } from "@/lib/routing";
import { VerifyForm } from "./verify-form";

export const metadata = { title: "Confirm your email" };

export default async function VerifyEmailPage(props: PageProps<"/verify-email">) {
  const me = await getSessionUser();
  if (!me) redirect("/login?next=/verify-email");
  if (me.emailVerifiedAt) redirect(me.onboardedAt ? await homeFor(me) : "/welcome");

  const sp = await props.searchParams;
  const db = await getDb();
  const status = await codeStatus(db, me);
  const notice =
    sp.unsent === "1"
      ? "We couldn't send the email just now. Ask for a new code below."
      : status.dead
        ? status.locked
          ? "Too many wrong tries on that code. Ask for a new one below."
          : "Your code has expired. Ask for a new one below."
        : null;
  const devCode = devCodeFor(me.id);

  return (
    <div>
      <div className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-primary-text">One more step</div>
      <h1 className="mt-1.5 text-[1.6rem]">Check your email</h1>
      <p className="mt-1 text-[13px] text-ink-secondary">
        We sent a 6-digit code to <span className="font-semibold text-ink">{me.email}</span>. It works for 15 minutes.
      </p>

      {devCode ? (
        <p className="mt-3 rounded-[var(--radius-control)] border border-dashed border-line-strong bg-canvas px-3 py-2 text-[12px] text-ink-secondary">
          Local dev, no mail server set up. Your code is <span className="font-mono font-bold tracking-[0.2em] text-ink">{devCode}</span>
        </p>
      ) : null}

      <VerifyForm serverNow={status.now} resendAt={status.resendAt} cooldownSeconds={RESEND_COOLDOWN_SECONDS} notice={notice} />

      <form action={startOver} className="mt-6 border-t border-line pt-4 text-[12.5px] text-ink-secondary">
        Wrong email?{" "}
        <button type="submit" className="font-semibold text-primary-text hover:underline">
          Start over
        </button>
      </form>
    </div>
  );
}
