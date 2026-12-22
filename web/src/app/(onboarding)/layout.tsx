import { AuthCard } from "@/components/auth/auth-card";
import { ClerkRoot } from "@/components/auth/clerk-root";

/** The first step of a new account carries on in the card they signed up in. */
export default function OnboardingLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkRoot>
      <AuthCard>{children}</AuthCard>
    </ClerkRoot>
  );
}
