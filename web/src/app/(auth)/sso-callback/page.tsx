import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";
import { SsoCallback } from "@/components/auth/sso-callback";
import { clerkEnabled } from "@/lib/auth-mode";

export const metadata = { title: "Signing in" };
// Decided per request, so turning Clerk on or off never depends on what the build saw.
export const dynamic = "force-dynamic";

/** Google sends people back here; Clerk finishes the sign-in and moves them on. */
export default function SsoCallbackPage() {
  if (!clerkEnabled()) redirect("/login");
  return (
    <div className="flex flex-col items-center py-10 text-center" role="status" aria-live="polite">
      <span className="flex size-12 items-center justify-center rounded-full bg-raised text-primary-text">
        <Loader2 className="size-5 animate-spin" />
      </span>
      <h1 className="mt-4 text-[1.35rem]">Signing you in</h1>
      <p className="mt-1.5 text-[13.5px] text-ink-secondary">Finishing up with Google. This takes a moment.</p>
      <SsoCallback />
      <div id="clerk-captcha" className="mt-4" />
    </div>
  );
}
