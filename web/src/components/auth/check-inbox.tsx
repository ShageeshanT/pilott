"use client";

import * as React from "react";
import { useActionState } from "react";
import { AlertCircle, MailCheck, RotateCw } from "lucide-react";
import { requestPasswordReset } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The login service sends one email a minute to an address, so asking sooner would do nothing. */
const COOLDOWN = 60;

/** Shown in place of the form once the emailed link is on its way. */
export function CheckInbox({ email, joining, alone }: { email: string; joining?: boolean; /** Nothing above it says what page this is. */ alone?: boolean }) {
  const Heading = alone ? "h1" : "h2";
  const [state, resend, sending] = useActionState(requestPasswordReset, null);
  const [left, setLeft] = React.useState(COOLDOWN);

  React.useEffect(() => {
    const id = setInterval(() => setLeft((n) => (n > 0 ? n - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, []);

  // A new email starts the wait again.
  const [seen, setSeen] = React.useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state?.ok) setLeft(COOLDOWN);
  }

  return (
    <div className="mt-5 rounded-3xl bg-raised p-5 text-[14px] low:mt-3 low:grid low:grid-cols-[1fr_13rem] low:items-center low:gap-x-5 low:p-4" role="status">
      <div>
        <MailCheck className="size-6 text-success low:hidden" />
        <Heading className={cn("mt-2.5 font-medium low:mt-0", alone ? "text-[1.35rem]" : "text-[16px]")}>Check your inbox</Heading>
        <p className="mt-1 text-ink-secondary">
          {joining ? "We sent a link to " : "If there's an account for "}
          <span className="font-medium wrap-anywhere text-ink">{email}</span>
          {joining ? ". Open it to choose your password and you're in." : ", a link is on its way."}
        </p>
        <p className="mt-2 text-[13px] text-ink-secondary">The email is called &ldquo;Reset your password&rdquo;. The link works once, for 3 hours. Look in spam too.</p>
      </div>
      <form action={resend} className="mt-4 low:mt-0">
        <input type="hidden" name="email" value={email} />
        <Button type="submit" variant="outline" className="w-full" disabled={sending || left > 0}>
          <RotateCw className={sending ? "animate-spin" : undefined} />
          {left > 0 ? `Send it again in ${left}s` : "Send it again"}
        </Button>
      </form>
      {state && !state.ok ? (
        <p className="mt-3 flex items-start gap-1.5 text-[13px] text-danger-dark low:col-span-2">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {state.error}
        </p>
      ) : null}
    </div>
  );
}
