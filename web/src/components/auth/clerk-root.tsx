import { ClerkProvider } from "@clerk/nextjs";
import { clerkAppearance } from "./clerk-appearance";
import { ClerkBridge } from "./clerk-bridge";

/** Mounts Clerk only when the server has both keys; without them the app runs on its own sign-in. */
export function ClerkRoot({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  if (!enabled) return children;
  return (
    <ClerkProvider signInUrl="/login" signUpUrl="/signup" appearance={clerkAppearance}>
      <ClerkBridge>{children}</ClerkBridge>
    </ClerkProvider>
  );
}
