import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { removalState } from "@/data/rejoin";
import { getDb, type Db } from "@/db/client";
import { roleAssignments, sessions, studentBranches, users, type User } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { suggestHandle } from "@/lib/handle";
import { findByEmail, linkByConfirmedEmail } from "@/lib/roster";

/** Someone another service has just vouched for. */
export type OutsideIdentity = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  imageUrl: string | null;
  /** Verified address only. An unverified one is never linked. */
  email: string | null;
};

/** The column that keeps this person's id at the service that vouched for them. */
export type OutsideKey = "clerkUserId" | "googleId";

function isUniqueViolation(err: unknown) {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}

/**
 * Maps an outside login onto the local account that holds roles, the roster link and the profile.
 * A verified email can claim a row that has no such id yet (the Student Branch account included).
 * A row that already belongs to a different id is left alone, and the answer is null.
 */
export async function provisionOutsideUser(identity: OutsideIdentity, key: OutsideKey): Promise<User | null> {
  const email = identity.email?.trim().toLowerCase() || null;
  if (!email) return null;
  const db = await getDb();
  const column = users[key];

  const [byId] = await db.select().from(users).where(eq(column, identity.id)).limit(1);
  if (byId) {
    if (email === byId.email) return byId;
    const [clash] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (clash) return byId;
    const [updated] = await db
      .update(users)
      .set({ email, emailVerifiedAt: byId.emailVerifiedAt ?? new Date(), updatedAt: new Date() })
      .where(eq(users.id, byId.id))
      .returning();
    if (updated) await linkByConfirmedEmail(db, updated);
    return updated ?? byId;
  }

  const google = { first: identity.firstName?.trim(), last: identity.lastName?.trim() };
  const [byEmail] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (byEmail) {
    if (byEmail[key] && byEmail[key] !== identity.id) return null;
    // With sign-up codes off, anyone could have registered this address with a password of their
    // own. Google has now proven who owns the inbox, so that password and its sessions stop working.
    // The Student Branch account is created from the server's own settings, never by sign-up, so it
    // keeps its shared password. A password in the Amplify login was chosen through a link sent to
    // this inbox, so its owner has proven the same thing already.
    const proven = byEmail.isOwner || !!byEmail.authUserId;
    // A sign-up nobody ever confirmed may carry a name someone else typed.
    const rename = !byEmail.emailVerifiedAt && google.first ? { firstName: google.first, lastName: google.last ?? "" } : {};
    const [linked] = await db
      .update(users)
      .set({
        [key]: identity.id,
        ...(proven ? {} : { passwordHash: null }),
        ...rename,
        emailVerifiedAt: byEmail.emailVerifiedAt ?? new Date(),
        avatarUrl: byEmail.avatarUrl ?? identity.imageUrl,
        updatedAt: new Date(),
      })
      .where(and(eq(users.id, byEmail.id), isNull(column)))
      .returning();
    if (linked) {
      if (!proven) await db.delete(sessions).where(eq(sessions.userId, linked.id));
      await linkByConfirmedEmail(db, linked);
      return linked;
    }
    const [again] = await db.select().from(users).where(eq(column, identity.id)).limit(1);
    return again ?? null;
  }

  // Google has proven the address, so the roster row under it is theirs: it fills in what Google left out.
  const [onRoster] = await findByEmail(db, email);
  const firstName = google.first || onRoster?.firstName?.trim() || "Member";
  const lastName = google.last || (google.first ? "" : onRoster?.lastName?.trim()) || "";
  try {
    // The account and its branch seat land together, so a failure never leaves someone signed in
    // with no branch (the next sign-in finds the account by its id and would not retry).
    const created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(users)
        .values({
          email,
          [key]: identity.id,
          passwordHash: null,
          firstName,
          lastName,
          handle: await suggestHandle(tx, firstName === "Member" ? email.split("@")[0] : firstName, lastName),
          avatarUrl: identity.imageUrl,
          emailVerifiedAt: new Date(),
        })
        .returning();
      await attachOnlyBranch(tx, row, onRoster?.branchId);
      return row;
    });
    await linkByConfirmedEmail(db, created);
    return created;
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    const [again] = await db.select().from(users).where(eq(column, identity.id)).limit(1);
    return again ?? null;
  }
}

/**
 * A brand-new account joins the branch its roster row belongs to, or the only branch there is,
 * unless an officer removed its owner before.
 */
export async function attachOnlyBranch(db: Db, user: User, rosterBranchId?: string | null) {
  const branches = await db.select({ id: studentBranches.id }).from(studentBranches);
  const branchId = rosterBranchId ?? (branches.length === 1 ? branches[0].id : null);
  if (!branchId) return;
  if (await removalState(branchId, user, db)) return;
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
