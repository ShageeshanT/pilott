import { and, eq, ne } from "drizzle-orm";
import type { Db } from "./client";
import { chapterCatalog, roleAssignments, users } from "./schema";
import { CHAPTER_CATALOG } from "./seed/catalog";
import { ensureSliitBranch, linkByEmail, seedSliitRoster, seedSliitSamples, SLIIT } from "./seed/sliit";
import { amplifyAuthEnabled, clerkEnabled } from "@/lib/auth-mode";
import { nextFreeHandle } from "@/lib/handle";
import { hashPassword } from "@/lib/password";
import { syncMemberStatus } from "@/lib/roster";

/**
 * Idempotent first-boot setup: chapter catalog, the Student Branch account, the SLIIT branch,
 * the roster from data/sliit-roster.csv and (optionally) sample content.
 */
export async function bootstrap(db: Db) {
  for (const entry of CHAPTER_CATALOG) {
    await db
      .insert(chapterCatalog)
      .values(entry)
      .onConflictDoUpdate({
        target: chapterCatalog.code,
        set: {
          name: entry.name,
          kind: entry.kind,
          commonInLk: entry.commonInLk,
          sortOrder: entry.sortOrder,
          description: entry.description ?? null,
        },
      });
  }

  // The Student Branch account (OWNER_EMAIL): the branch's own account, above the ExCom, and the
  // only one with the admin console. Created once; the password is never reset on boot.
  const email = (process.env.OWNER_EMAIL ?? "admin@pilott.local").toLowerCase();
  let [sb] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!sb) {
    const password = process.env.OWNER_PASSWORD;
    const production = process.env.NODE_ENV === "production" || !!process.env.VERCEL;
    // With either login service the branch account can set its own password there, so none is needed here.
    const outsideLogin = clerkEnabled() || amplifyAuthEnabled();
    const usablePassword = password && password !== "change-me-please" && password.length >= 8 ? password : null;
    // The Vercel build runs this from a script, where NODE_ENV is not set yet.
    if (production && !outsideLogin && !usablePassword) {
      throw new Error("[pilott] Set OWNER_PASSWORD (8+ characters) before the first production boot; it becomes the Student Branch account's password.");
    }
    const firstName = process.env.OWNER_FIRST_NAME ?? "IEEE SB";
    const lastName = process.env.OWNER_LAST_NAME ?? "SLIIT";
    [sb] = await db
      .insert(users)
      .values({
        email,
        passwordHash: usablePassword ? await hashPassword(usablePassword) : outsideLogin ? null : await hashPassword(password ?? "Pilott@2026"),
        firstName,
        lastName,
        handle: await nextFreeHandle(db, process.env.OWNER_HANDLE ?? "sliit-ieee"),
        headline: `Official account of the ${SLIIT.name}`,
        university: SLIIT.university,
        websiteUrl: SLIIT.websiteUrl,
        isOwner: true,
        // The address comes from the server's own configuration, so there is nothing to confirm.
        emailVerifiedAt: new Date(),
        onboardedAt: new Date(),
      })
      .returning();
    console.log(`[pilott] Student Branch account ready: ${email}`);
  } else if (!sb.isOwner || !sb.emailVerifiedAt || !sb.onboardedAt) {
    await db
      .update(users)
      .set({ isOwner: true, emailVerifiedAt: sb.emailVerifiedAt ?? new Date(), onboardedAt: sb.onboardedAt ?? new Date() })
      .where(eq(users.id, sb.id));
  }
  // There is exactly one Student Branch account. An earlier owner (for example the person who set
  // the app up) keeps every seat they hold, such as SB Chair, but not the platform-owner flag.
  const demoted = await db.update(users).set({ isOwner: false, updatedAt: new Date() }).where(and(eq(users.isOwner, true), ne(users.id, sb.id))).returning({ email: users.email });
  for (const d of demoted) console.log(`[pilott] ${d.email} is no longer the platform owner; the Student Branch account is ${email}`);

  const branch = await ensureSliitBranch(db);
  await ensureBranchAccountSeat(db, branch.id, sb.id);
  await seedSliitRoster(db, branch.id);
  await linkByEmail(db, sb);
  await syncMemberStatus(db);

  if (process.env.SEED_DEMO === "true") {
    if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
      console.warn("[pilott] SEED_DEMO is ignored in production.");
    } else {
      await seedSliitSamples(db, branch, sb);
    }
  }
}

/** The branch account belongs to its branch as the "owner" row, not as an ExCom seat (idempotent). */
async function ensureBranchAccountSeat(db: Db, branchId: string, userId: string) {
  await db
    .insert(roleAssignments)
    .values({ userId, scopeType: "branch", scopeId: branchId, branchId, role: "owner", positionTitle: "Student Branch" })
    .onConflictDoUpdate({
      target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
      set: { role: "owner", positionTitle: "Student Branch", termStart: null, termEnd: null, updatedAt: new Date() },
    });
}
