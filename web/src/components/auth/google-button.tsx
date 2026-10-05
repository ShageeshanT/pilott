"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { useSignIn, useSignUp } from "@clerk/nextjs/legacy";
import { Button } from "@/components/ui/button";

/** Google's four-colour "G", drawn to its brand guidelines. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="size-[18px]">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function clerkMessage(err: unknown) {
  const first = (err as { errors?: { longMessage?: string; message?: string }[] } | null)?.errors?.[0];
  return first?.longMessage || first?.message || "Google sign-in is not available right now. Use your email and password instead.";
}

/**
 * "Continue with Google": hands the browser to Google, which comes back to /sso-callback. New people
 * get an account there and existing ones are signed in, whichever page they started from.
 */
export function GoogleButton({ mode, next }: { mode: "sign-in" | "sign-up"; next: string }) {
  const signIn = useSignIn();
  const signUp = useSignUp();
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const ready = mode === "sign-up" ? signUp.isLoaded : signIn.isLoaded;
  const started = React.useRef(false);

  // The button never looks disabled while Clerk's script loads: a click before then waits for it.
  React.useEffect(() => {
    if (!pending || !ready || started.current) return;
    started.current = true;
    const params = { strategy: "oauth_google" as const, redirectUrl: "/sso-callback", redirectUrlComplete: next };
    const start = mode === "sign-up" && signUp.isLoaded ? signUp.signUp.authenticateWithRedirect(params) : signIn.isLoaded ? signIn.signIn.authenticateWithRedirect(params) : null;
    start?.catch((err: unknown) => {
      started.current = false;
      setError(clerkMessage(err));
      setPending(false);
    });
  }, [pending, ready, mode, next, signIn, signUp]);

  // If Clerk never loads (an outage, a wrong key), say so instead of spinning forever.
  React.useEffect(() => {
    if (!pending || ready) return;
    const t = window.setTimeout(() => {
      setError("Google sign-in is not reachable right now. Use your email and password instead.");
      setPending(false);
    }, 8000);
    return () => window.clearTimeout(t);
  }, [pending, ready]);

  return (
    <div>
      <Button
        type="button"
        variant="outline"
        size="xl"
        className="w-full gap-3 light:bg-surface"
        onClick={() => {
          setError(null);
          setPending(true);
        }}
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? <Loader2 className="animate-spin" /> : <GoogleMark />}
        {pending ? "Opening Google…" : "Continue with Google"}
      </Button>
      {error ? (
        <p role="alert" className="mt-2 text-center text-[12.5px] text-danger-dark">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** The quiet line between the Google button and the email form. */
export function OrDivider({ label = "or use your email" }: { label?: string }) {
  return (
    <div className="my-5 flex items-center gap-3 text-[12px] font-medium text-ink-muted">
      <span className="h-px flex-1 bg-line-strong/70" />
      {label}
      <span className="h-px flex-1 bg-line-strong/70" />
    </div>
  );
}
