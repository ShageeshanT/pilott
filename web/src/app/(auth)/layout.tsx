import { AuthCard } from "@/components/auth/auth-card";
import { AuthSwitch } from "@/components/auth/auth-switch";
import { ClerkRoot } from "@/components/auth/clerk-root";

/** Sign-in, sign-up, the email code and a new password, all in the same card. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkRoot>
      <AuthCard top={<AuthSwitch />}>{children}</AuthCard>
    </ClerkRoot>
  );
}
