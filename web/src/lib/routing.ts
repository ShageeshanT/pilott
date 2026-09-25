import "server-only";
import { inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { studentBranches } from "@/db/schema";
import type { CurrentUser } from "./auth";
import { branchIdsOf } from "./permissions";

/** Where a signed-in user lands: their branch first, the owner console for owners without a branch, else the join page. */
export async function homeFor(user: CurrentUser) {
  const ids = branchIdsOf(user);
  if (ids.length) {
    const db = await getDb();
    const [b] = await db.select({ slug: studentBranches.slug }).from(studentBranches).where(inArray(studentBranches.id, ids)).limit(1);
    if (b) return `/b/${b.slug}`;
  }
  if (user.isOwner) return "/owner";
  return "/no-branch";
}
