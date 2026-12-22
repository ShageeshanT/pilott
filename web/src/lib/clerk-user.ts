import "server-only";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { users, type User } from "@/db/schema";
import { clerkEnabled } from "@/lib/auth-mode";
import { provisionOutsideUser, type OutsideIdentity } from "@/lib/outside-user";

export type ClerkIdentity = OutsideIdentity;

export const provisionClerkUser = (identity: ClerkIdentity) => provisionOutsideUser(identity, "clerkUserId");

/**
 * Ends the Clerk session behind this request. The browser normally signs itself out first (see
 * ClerkBridge); this is the fallback: the session is revoked at Clerk, and the short-lived session
 * token is dropped so the page this request redirects to already sees a signed-out visitor.
 */
export async function endClerkSession() {
  if (!clerkEnabled()) return;
  try {
    const { auth, clerkClient } = await import("@clerk/nextjs/server");
    const { sessionId } = await auth();
    if (sessionId) await (await clerkClient()).sessions.revokeSession(sessionId);
  } catch (err) {
    console.error("[clerk] could not end the session:", err);
  }
  const store = await cookies();
  for (const c of store.getAll()) {
    if (c.name === "__session" || c.name.startsWith("__session_")) store.delete(c.name);
  }
}

/** Removes the person from Clerk too, so a deleted account cannot come back on the next Google sign-in. */
export async function deleteClerkUser(clerkUserId: string | null) {
  if (!clerkUserId || !clerkEnabled()) return;
  try {
    const { clerkClient } = await import("@clerk/nextjs/server");
    await (await clerkClient()).users.deleteUser(clerkUserId);
  } catch (err) {
    console.error("[clerk] could not delete the Clerk user:", err);
  }
}

/** Drop the Clerk id. The person, their roles and their service letters stay. */
export async function detachClerkUser(clerkUserId: string) {
  const db = await getDb();
  await db.update(users).set({ clerkUserId: null, updatedAt: new Date() }).where(eq(users.clerkUserId, clerkUserId));
}

/** The local account for the current Clerk session, created on first sight. */
export async function userFromClerkSession(): Promise<User | null> {
  if (!clerkEnabled()) return null;
  try {
    const { auth, clerkClient } = await import("@clerk/nextjs/server");
    const { userId } = await auth();
    if (!userId) return null;
    const db = await getDb();
    const [existing] = await db.select().from(users).where(eq(users.clerkUserId, userId)).limit(1);
    if (existing) return existing;
    const client = await clerkClient();
    const remote = await client.users.getUser(userId);
    const primary = remote.emailAddresses.find((e) => e.id === remote.primaryEmailAddressId);
    const email = primary?.verification?.status === "verified" ? primary.emailAddress : null;
    return provisionClerkUser({
      id: remote.id,
      firstName: remote.firstName,
      lastName: remote.lastName,
      imageUrl: remote.imageUrl,
      email,
    });
  } catch (err) {
    console.error("[clerk] could not read the session:", err);
    return null;
  }
}

export function identityFromClerkWebhook(data: {
  id?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  image_url?: string | null;
  primary_email_address_id?: string | null;
  email_addresses?: { id: string; email_address: string; verification?: { status?: string | null } | null }[] | null;
}): ClerkIdentity | null {
  if (!data.id) return null;
  const primary = data.email_addresses?.find((e) => e.id === data.primary_email_address_id);
  const email = primary?.verification?.status === "verified" ? primary.email_address : null;
  return {
    id: data.id,
    firstName: data.first_name ?? null,
    lastName: data.last_name ?? null,
    imageUrl: data.image_url ?? null,
    email,
  };
}
