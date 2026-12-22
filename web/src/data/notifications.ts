import { cache } from "react";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { notifications, studentBranches } from "@/db/schema";

/** How many lines under the bell this person has not opened. Cached per request: every page's shell shows it. */
export const unreadCount = cache(async (userId: string) => {
  const db = await getDb();
  const [row] = await db
    .select({ n: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return row?.n ?? 0;
});

export async function listNotifications(userId: string, limit = 100) {
  const db = await getDb();
  const rows = await db
    .select({ note: notifications, slug: studentBranches.slug })
    .from(notifications)
    .leftJoin(studentBranches, eq(studentBranches.id, notifications.branchId))
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(limit);
  return rows.map(({ note, slug }) => ({
    id: note.id,
    kind: note.kind,
    title: note.title,
    body: note.body,
    href: slug ? `/b/${slug}${note.path}` : note.path,
    unread: !note.readAt,
    createdAt: note.createdAt,
  }));
}

export type NotificationRow = Awaited<ReturnType<typeof listNotifications>>[number];
