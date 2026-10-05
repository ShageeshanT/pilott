"use client";

import * as React from "react";

/**
 * Lets the app shell sign the browser out of Clerk before the server clears the Pilott session.
 * Kept free of Clerk imports, so pages pay nothing for it while Clerk is switched off.
 */
export const ClerkSignOutContext = React.createContext<(() => Promise<void>) | null>(null);

/** Null unless Clerk is on. */
export function useClerkSignOut() {
  return React.useContext(ClerkSignOutContext);
}
