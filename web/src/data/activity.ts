import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { activityLog, users } from "@/db/schema";
import { publicUserColumns } from "./people";

export async function recentActivity(branchId: string, limit = 10, actorUserId?: string) {
  const db = await getDb();
  return db
    .select({ activity: activityLog, actor: publicUserColumns })
    .from(activityLog)
    .leftJoin(users, eq(users.id, activityLog.actorUserId))
    .where(actorUserId ? and(eq(activityLog.branchId, branchId), eq(activityLog.actorUserId, actorUserId)) : eq(activityLog.branchId, branchId))
    .orderBy(desc(activityLog.createdAt))
    .limit(limit);
}
