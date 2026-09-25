import type { Db } from "@/db/client";
import { activityLog } from "@/db/schema";

export async function logActivity(
  db: Db,
  input: {
    branchId?: string | null;
    actorUserId?: string | null;
    action: string;
    entityType?: string;
    entityId?: string | null;
    summary: string;
    meta?: Record<string, unknown>;
  },
) {
  await db.insert(activityLog).values({
    branchId: input.branchId ?? null,
    actorUserId: input.actorUserId ?? null,
    action: input.action,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    summary: input.summary,
    meta: input.meta ?? null,
  });
}
