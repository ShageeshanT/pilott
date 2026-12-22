import "server-only";
import { and, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { roleAssignments, users } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { linkByConfirmedEmail } from "@/lib/roster";

/**
 * Marks the address as confirmed, links the roster by it and announces the join in each branch
 * the person signed up to.
 */
export async function confirmEmail(db: Db, user: { id: string; email: string; firstName: string; lastName: string }) {
  const now = new Date();
  await db.update(users).set({ emailVerifiedAt: now, updatedAt: now }).where(eq(users.id, user.id));
  const member = await linkByConfirmedEmail(db, user);
  const seats = await db
    .select({ branchId: roleAssignments.branchId })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.userId, user.id), eq(roleAssignments.scopeType, "branch")));
  for (const { branchId } of seats) {
    if (!branchId) continue;
    await logActivity(db, {
      branchId,
      actorUserId: user.id,
      action: "user.joined",
      entityType: "user",
      entityId: user.id,
      summary: `${user.firstName} ${user.lastName} joined the branch${member ? " (verified IEEE member)" : ""}`,
    });
  }
}
