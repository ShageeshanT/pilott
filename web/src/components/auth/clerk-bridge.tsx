"use client";

import * as React from "react";
import { useClerk } from "@clerk/nextjs";
import { ClerkSignOutContext } from "./sign-out-context";

/**
 * Inside ClerkProvider: hands the app shell a sign-out that clears Clerk's cookies in this browser.
 * The callback replaces Clerk's own redirect, so the Pilott sign-out action decides where to go next.
 */
export function ClerkBridge({ children }: { children: React.ReactNode }) {
  const clerk = useClerk();
  const signOut = React.useCallback(async () => {
    if (!clerk.loaded || !clerk.session) return;
    try {
      await clerk.signOut(() => undefined);
    } catch (err) {
      console.error("[clerk] browser sign-out:", err);
    }
  }, [clerk]);
  return <ClerkSignOutContext.Provider value={signOut}>{children}</ClerkSignOutContext.Provider>;
}
