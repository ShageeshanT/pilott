import { eq } from "drizzle-orm";
import type { Db } from "./client";
import { chapterCatalog, users } from "./schema";
import { CHAPTER_CATALOG } from "./seed/catalog";
import { ensureBranchChair, ensureSliitBranch, linkByEmail, seedSliitRoster, seedSliitSamples } from "./seed/sliit";
import { suggestHandle } from "@/lib/handle";
import { hashPassword } from "@/lib/password";
import { syncMemberStatus } from "@/lib/roster";

/**
 * Idempotent first-boot setup: chapter catalog, the platform admin account, the SLIIT branch,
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

  // Platform admin (also the branch Chair). Created once; the password is never reset on boot.
  const email = (process.env.OWNER_EMAIL ?? "admin@pilott.local").toLowerCase();
  let [admin] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!admin) {
    const firstName = process.env.OWNER_FIRST_NAME ?? "Pilott";
    const lastName = process.env.OWNER_LAST_NAME ?? "Admin";
    [admin] = await db
      .insert(users)
      .values({
        email,
        passwordHash: await hashPassword(process.env.OWNER_PASSWORD ?? "Pilott@2026"),
        firstName,
        lastName,
        handle: await suggestHandle(db, firstName, lastName),
        headline: "Branch Chair · IEEE Student Branch of SLIIT",
        isOwner: true,
        // The address comes from the server's own configuration, so there is nothing to confirm.
        emailVerifiedAt: new Date(),
      })
      .returning();
    console.log(`[pilott] admin account ready: ${email}`);
  } else if (!admin.isOwner || !admin.emailVerifiedAt) {
    await db
      .update(users)
      .set({ isOwner: true, emailVerifiedAt: admin.emailVerifiedAt ?? new Date() })
      .where(eq(users.id, admin.id));
  }

  const branch = await ensureSliitBranch(db);
  await ensureBranchChair(db, branch.id, admin.id);
  await seedSliitRoster(db, branch.id);
  await linkByEmail(db, admin);
  await syncMemberStatus(db);

  if (process.env.SEED_DEMO === "true") {
    await seedSliitSamples(db, branch, admin);
  }
}
