/**
 * True on AWS Amplify, which sets both of these for the app. Its login service then keeps the
 * passwords and sends the confirmation and reset emails; roles, profiles and sessions stay here.
 */
export function amplifyAuthEnabled() {
  return Boolean(process.env.AMPLIFY_BACKEND_URL?.trim() && process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY?.trim());
}

/** True only when both Clerk keys are set. Empty keys keep the existing password sign-in. */
export function clerkEnabled() {
  return Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() && process.env.CLERK_SECRET_KEY?.trim());
}

/**
 * Who runs "Continue with Google". Clerk when its keys are set; otherwise Pilott talks to Google
 * itself, once it has a Google client (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET); otherwise nobody,
 * and the button is not shown.
 */
export function googleSignIn(): "clerk" | "direct" | null {
  if (clerkEnabled()) return "clerk";
  return process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim() ? "direct" : null;
}
