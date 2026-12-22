import { clerkEnabled } from "@/lib/auth-mode";
import { LazyClerkShell } from "./clerk-lazy";

/**
 * Mounts Clerk only when the server has both keys; without them the app runs on its own sign-in.
 * Around the sign-in pages and the signed-in ones: a visitor reading the public pages does not load it.
 */
export function ClerkRoot({ children }: { children: React.ReactNode }) {
  if (!clerkEnabled()) return children;
  return <LazyClerkShell publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY!.trim()}>{children}</LazyClerkShell>;
}
