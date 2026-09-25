import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { activityLog, users } from "@/db/schema";
import { publicUserColumns } from "./people";

export async function recentActivity(branchId: string, limit = 10) {
  const db = await getDb();
  return db
    .select({ activity: activityLog, actor: publicUserColumns })
    .from(activityLog)
    .leftJoin(users, eq(users.id, activityLog.actorUserId))
    .where(eq(activityLog.branchId, branchId))
    .orderBy(desc(activityLog.createdAt))
    .limit(limit);
}
