import { createHash } from "node:crypto";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";
import { activityLog, roleAssignments, users } from "@/db/schema";
import { userColumnsWithEmail } from "./people";

/** The steps of being taken out of a branch and asking to come back. The latest one for a person counts. */
const STEPS = ["member.removed", "member.asked_back", "member.let_back"];

/**
 * Kept with each of those steps, so that deleting the account and signing up again with the same
 * address is not a way round the ExCom. A fingerprint, because the address itself goes with the account.
 */
export const addressMark = (email: string) => ({ address: createHash("sha256").update(`pilott:${email.trim().toLowerCase()}`).digest("hex") });

/** Whether an officer took this person out of the branch, and whether they have asked to come back since. */
export async function removalState(branchId: string, person: { id?: string; email: string }, within?: Db): Promise<"removed" | "asked" | null> {
  const db = within ?? (await getDb());
  const [last] = await db
    .select({ action: activityLog.action })
    .from(activityLog)
    .where(and(eq(activityLog.branchId, branchId), eq(activityLog.entityType, "user"), or(person.id ? eq(activityLog.entityId, person.id) : undefined, sql`${activityLog.meta}->>'address' = ${addressMark(person.email).address}`), inArray(activityLog.action, STEPS)))
    .orderBy(desc(activityLog.createdAt), desc(activityLog.id))
    .limit(1);
  return last?.action === "member.removed" ? "removed" : last?.action === "member.asked_back" ? "asked" : null;
}

/** People an officer removed who are asking to come back, oldest first. For the SB ExCom. */
export async function askingBack(branchId: string) {
  const db = await getDb();
  const last = db
    .selectDistinctOn([activityLog.entityId], { userId: activityLog.entityId, action: activityLog.action, at: activityLog.createdAt })
    .from(activityLog)
    .where(and(eq(activityLog.branchId, branchId), eq(activityLog.entityType, "user"), inArray(activityLog.action, STEPS)))
    .orderBy(activityLog.entityId, desc(activityLog.createdAt), desc(activityLog.id))
    .as("last");
  return db
    .select({ user: userColumnsWithEmail, askedAt: last.at })
    .from(last)
    .innerJoin(users, eq(users.id, last.userId))
    .where(and(eq(last.action, "member.asked_back"), sql`not exists (select 1 from ${roleAssignments} where ${roleAssignments.userId} = ${users.id} and ${roleAssignments.branchId} = ${branchId})`))
    .orderBy(last.at);
}
