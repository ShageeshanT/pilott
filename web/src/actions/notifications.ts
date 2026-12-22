"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { branchUserIds } from "@/data/people";
import { getDb } from "@/db/client";
import { notifications, studentBranches } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, idOf, SIGNED_OUT, str, strList, succeed, type ActionState } from "@/lib/action-state";
import { logActivity } from "@/lib/activity";
import { isUuid, safeId } from "@/lib/ids";
import { notify } from "@/lib/notify";
import { canManageBranch } from "@/lib/permissions";
import { fullName, pluralize } from "@/lib/utils";

/** Opening one line, or "Mark all as read" when no id is sent. */
export async function markRead(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const id = str(fd, "id");
  const db = await getDb();
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, me.id), isNull(notifications.readAt), ...(id ? [eq(notifications.id, safeId(id))] : [])));
  revalidatePath("/", "layout");
  return succeed();
}

/** Tapping a line under the bell: it counts as read and opens what it is about. */
export async function openNotification(fd: FormData): Promise<void> {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const db = await getDb();
  const [row] = await db
    .select({ id: notifications.id, path: notifications.path, readAt: notifications.readAt, slug: studentBranches.slug })
    .from(notifications)
    .leftJoin(studentBranches, eq(studentBranches.id, notifications.branchId))
    .where(and(eq(notifications.id, safeId(str(fd, "id"))), eq(notifications.userId, me.id)))
    .limit(1);
  if (!row) redirect("/notifications");
  if (!row.readAt) await db.update(notifications).set({ readAt: new Date() }).where(eq(notifications.id, row.id));
  revalidatePath("/", "layout");
  redirect((row.slug ? `/b/${row.slug}${row.path}` : row.path) || "/");
}

/** A message from the SB ExCom to the people picked on the People page, or (to = "everyone") the whole branch. */
export async function sendAnnouncement(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  if (!canManageBranch(me, branchId)) return fail("Only the SB ExCom can send announcements.");
  const title = str(fd, "title");
  const body = str(fd, "body");
  if (title.length < 3) return fail("Give it a title.", { title: "At least 3 characters" });
  if (title.length > 120) return fail("That title is too long.", { title: "Up to 120 characters" });
  if (body.length > 1000) return fail("That message is too long.", { body: "Up to 1000 characters" });

  // Said out loud, never guessed: a list that came through empty must not reach the whole branch.
  const everyone = str(fd, "to") === "everyone";
  const picked = strList(fd, "userId").filter(isUuid);
  if (!everyone && !picked.length) return fail("Pick at least one person.");
  const db = await getDb();
  // Only people in this branch, whatever ids were sent.
  const sent = await notify(db, await branchUserIds(branchId, everyone ? undefined : picked), { branchId, kind: "announcement", title, body, path: "" }, me.id);
  if (!sent) return fail("There is nobody else to send this to.");
  await logActivity(db, { branchId, actorUserId: me.id, action: "announcement.sent", entityType: "branch", entityId: branchId, summary: `${fullName(me)} sent "${title}" to ${pluralize(sent, "person", "people")}` });
  revalidatePath("/", "layout");
  return succeed(`Sent to ${pluralize(sent, "person", "people")}.`);
}
