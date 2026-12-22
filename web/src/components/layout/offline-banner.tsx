"use client";

import * as React from "react";
import { useOffline } from "next/offline";
import { WifiOff } from "lucide-react";

/**
 * A line at the bottom of every page while the connection is gone. Next keeps a tapped link or a
 * pressed Save waiting and sends it once the connection is back, so nothing has to be done twice.
 */
export function OfflineBanner() {
  const offline = useOffline();

  React.useEffect(() => {
    // The offline page for reloads. Not in development, where a kept file would hide a change.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Private windows can refuse it. The app works the same without.
    });
  }, []);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] max-md:bottom-[calc(5rem+env(safe-area-inset-bottom))] flex justify-center px-4">
      {offline ? (
        <p className="flex items-center gap-2.5 rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-canvas shadow-[var(--shadow-pop)] animate-fade-in">
          <WifiOff className="size-4 shrink-0" />
          You&apos;re offline. What you do now is sent when you&apos;re back.
        </p>
      ) : null}
    </div>
  );
}
