import "server-only";
import { cookies } from "next/headers";
import { and, eq, isNull } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";
import { roleAssignments, sessions, studentBranches, users, type User } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { clerkEnabled } from "@/lib/auth-mode";
import { nextFreeHandle } from "@/lib/handle";
import { linkByConfirmedEmail } from "@/lib/roster";

export type ClerkIdentity = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  imageUrl: string | null;
  /** Verified primary email only. An unverified address is never linked. */
  email: string | null;
};

function isUniqueViolation(err: unknown) {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}

/**
 * Maps a Clerk user onto the local account that holds roles, the roster link and the profile.
 * A verified email can claim a row that has no Clerk id yet (the Student Branch account included).
 * A row that already belongs to a different Clerk id is left alone.
 */
export async function provisionClerkUser(identity: ClerkIdentity): Promise<User | null> {
  const email = identity.email?.trim().toLowerCase() || null;
  if (!email) return null;
  const db = await getDb();

  const [byClerk] = await db.select().from(users).where(eq(users.clerkUserId, identity.id)).limit(1);
  if (byClerk) {
    if (email === byClerk.email) return byClerk;
    const [clash] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (clash) return byClerk;
    const [updated] = await db
      .update(users)
      .set({ email, emailVerifiedAt: byClerk.emailVerifiedAt ?? new Date(), updatedAt: new Date() })
      .where(eq(users.id, byClerk.id))
      .returning();
    if (updated) await linkByConfirmedEmail(db, updated);
    return updated ?? byClerk;
  }

  const [byEmail] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (byEmail) {
    if (byEmail.clerkUserId && byEmail.clerkUserId !== identity.id) return null;
    // With sign-up codes off, anyone could have registered this address with a password of their
    // own. Google has now proven who owns the inbox, so that password and its sessions stop working.
    // The Student Branch account is created from the server's own settings, never by sign-up, so it
    // keeps its shared password.
    const keepPassword = byEmail.isOwner;
    const [linked] = await db
      .update(users)
      .set({
        clerkUserId: identity.id,
        ...(keepPassword ? {} : { passwordHash: null }),
        emailVerifiedAt: byEmail.emailVerifiedAt ?? new Date(),
        avatarUrl: byEmail.avatarUrl ?? identity.imageUrl,
        updatedAt: new Date(),
      })
      .where(and(eq(users.id, byEmail.id), isNull(users.clerkUserId)))
      .returning();
    if (linked) {
      if (!keepPassword) await db.delete(sessions).where(eq(sessions.userId, linked.id));
      await linkByConfirmedEmail(db, linked);
      return linked;
    }
    const [again] = await db.select().from(users).where(eq(users.clerkUserId, identity.id)).limit(1);
    return again ?? null;
  }

  const firstName = identity.firstName?.trim() || "Member";
  const lastName = identity.lastName?.trim() || "";
  try {
    // The account and its branch seat land together, so a failure never leaves someone signed in
    // with no branch (the next sign-in finds the account by its Clerk id and would not retry).
    const created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(users)
        .values({
          email,
          clerkUserId: identity.id,
          passwordHash: null,
          firstName,
          lastName,
          handle: await nextFreeHandle(tx, email.split("@")[0] || "member"),
          avatarUrl: identity.imageUrl,
          emailVerifiedAt: new Date(),
        })
        .returning();
      await attachOnlyBranch(tx, row);
      return row;
    });
    await linkByConfirmedEmail(db, created);
    return created;
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    const [again] = await db.select().from(users).where(eq(users.clerkUserId, identity.id)).limit(1);
    return again ?? null;
  }
}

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

/** A brand-new account joins the branch when the workspace has exactly one. */
async function attachOnlyBranch(db: Db, user: User) {
  const branches = await db.select({ id: studentBranches.id }).from(studentBranches);
  if (branches.length !== 1) return;
  const branchId = branches[0].id;
  await db
    .insert(roleAssignments)
    .values({ userId: user.id, scopeType: "branch", scopeId: branchId, branchId, role: "volunteer" })
    .onConflictDoNothing({ target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId] });
  await logActivity(db, {
    branchId,
    actorUserId: user.id,
    action: "user.joined",
    entityType: "user",
    entityId: user.id,
    summary: `${user.firstName} ${user.lastName}`.trim() + " joined the branch",
  });
}
