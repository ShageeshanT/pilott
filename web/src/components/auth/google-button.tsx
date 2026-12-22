"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { useSignIn, useSignUp } from "@clerk/nextjs/legacy";
import { GoogleMark } from "@/components/auth/google-mark";
import { Button } from "@/components/ui/button";

function clerkMessage(err: unknown) {
  const first = (err as { errors?: { longMessage?: string; message?: string }[] } | null)?.errors?.[0];
  return first?.longMessage || first?.message || "Google sign-in is not available right now. Use your email and password instead.";
}

/**
 * "Continue with Google" through Clerk: hands the browser to Google, which comes back to /sso-callback. New people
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
      {/* Where Clerk puts its bot check, in the rare case it wants one. */}
      <div id="clerk-captcha" />
    </div>
  );
}
