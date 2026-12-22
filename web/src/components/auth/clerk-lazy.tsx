"use client";

import * as React from "react";

/**
 * Everything on the pages that needs Clerk, fetched only when it is shown. Pages import these instead
 * of the real ones: a plain import would send Clerk's 200 KB to every visitor, switched on or not.
 * React's lazy rather than next/dynamic, which announces files that Turbopack never writes (a 404 each).
 * Each one sits in a function of its own because a server page cannot render a lazy component directly.
 */
const Shell = React.lazy(() => import("./clerk-shell").then((m) => ({ default: m.ClerkShell })));
const Google = React.lazy(() => import("./google-button").then((m) => ({ default: m.GoogleButton })));
const SignInSteps = React.lazy(() => import("./clerk-steps").then((m) => ({ default: m.ClerkSignInSteps })));
const SignUpSteps = React.lazy(() => import("./clerk-steps").then((m) => ({ default: m.ClerkSignUpSteps })));

export function LazyClerkShell(props: { publishableKey: string; children: React.ReactNode }) {
  return <Shell {...props} />;
}

export function ClerkGoogleButton(props: { mode: "sign-in" | "sign-up"; next: string }) {
  return <Google {...props} />;
}

export function ClerkSignInSteps() {
  return <SignInSteps />;
}

export function ClerkSignUpSteps() {
  return <SignUpSteps />;
}
