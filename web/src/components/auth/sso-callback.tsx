"use client";

import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";

/** Finishes the Google round trip: signs the person in, or creates their account, then moves on. */
export function SsoCallback() {
  return (
    <AuthenticateWithRedirectCallback
      signInUrl="/login"
      signUpUrl="/signup"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      // Extra steps open Clerk's own screens on the sub-paths of /login and /signup.
      firstFactorUrl="/login/factor-one"
      secondFactorUrl="/login/factor-two"
      continueSignUpUrl="/signup/continue"
      verifyEmailAddressUrl="/signup/verify-email-address"
    />
  );
}
