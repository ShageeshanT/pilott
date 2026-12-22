"use client";

import { ClerkProvider } from "@clerk/nextjs";
import { clerkAppearance } from "./clerk-appearance";
import { ClerkBridge } from "./clerk-bridge";

/** Clerk around the pages it serves. The key comes from the server, so one build works with or without Clerk. */
export function ClerkShell({ publishableKey, children }: { publishableKey: string; children: React.ReactNode }) {
  return (
    <ClerkProvider publishableKey={publishableKey} signInUrl="/login" signUpUrl="/signup" appearance={clerkAppearance}>
      <ClerkBridge>{children}</ClerkBridge>
    </ClerkProvider>
  );
}
