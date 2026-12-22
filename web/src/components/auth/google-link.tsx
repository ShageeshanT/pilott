"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { GoogleMark } from "@/components/auth/google-mark";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * "Continue with Google" when Pilott talks to Google itself: a plain link, so it works before (and
 * without) any script. The page's own router must not follow it: it leaves the site.
 */
export function GoogleLink({ from, next }: { from: "login" | "signup"; next: string }) {
  const [pending, setPending] = React.useState(false);
  const query = new URLSearchParams({ from, ...(next && next !== "/" ? { next } : {}) });

  // Coming back with the browser's Back button shows this page as it was left: ready to press again.
  React.useEffect(() => {
    const reset = () => setPending(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <a
      href={`/api/google?${query}`}
      className={cn(buttonVariants({ variant: "outline", size: "xl" }), "w-full gap-3 light:bg-surface", pending && "pointer-events-none opacity-60")}
      aria-busy={pending}
      onClick={(e) => {
        if (pending) e.preventDefault();
        // A new tab or window leaves this page as it is.
        else if (!e.ctrlKey && !e.metaKey && !e.shiftKey) setPending(true);
      }}
    >
      {pending ? <Loader2 className="animate-spin" /> : <GoogleMark />}
      {pending ? "Opening Google…" : "Continue with Google"}
    </a>
  );
}
