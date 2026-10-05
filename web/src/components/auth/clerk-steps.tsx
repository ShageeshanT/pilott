"use client";

import { SignIn, SignUp } from "@clerk/nextjs";

/**
 * Clerk's own screens, used only for the extra steps a Google sign-in can need (a second factor,
 * a missing detail on a new account). The first screen of /login and /signup is Pilott's own.
 */
export function ClerkSignInSteps() {
  return <SignIn routing="path" path="/login" signUpUrl="/signup" fallbackRedirectUrl="/" />;
}

export function ClerkSignUpSteps() {
  return <SignUp routing="path" path="/signup" signInUrl="/login" fallbackRedirectUrl="/" />;
}
