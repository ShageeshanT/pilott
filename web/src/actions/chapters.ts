"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { chapterCatalog, chapters, roleAssignments, studentBranches } from "@/db/schema";
import { chapterDisplayName } from "@/db/seed/catalog";
import { getCurrentUser } from "@/lib/auth";
import { fail, fromZod, idOf, SIGNED_OUT, str, strList, succeed, type ActionState } from "@/lib/action-state";
import { chapterValues, keepOthers, mergeNote } from "@/lib/form-values";
import { isUuid } from "@/lib/ids";
import { keepPastPosition } from "@/lib/membership";
import { canManageBranch, canManageChapter } from "@/lib/permissions";
import { slugify } from "@/lib/utils";
import { logActivity } from "@/lib/activity";

/** Owner/admin ticks which chapters the branch has. Unticked chapters are removed with their officer roles. */
export async function saveBranchChapters(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  if (!canManageBranch(me, branchId)) return fail("Only branch admins can change chapters.");
  const wanted = new Set(strList(fd, "catalogId").filter(isUuid));

  const db = await getDb();
  const [branch] = await db.select().from(studentBranches).where(eq(studentBranches.id, branchId)).limit(1);
  if (!branch) return fail("Branch not found.");
  const existing = await db.select().from(chapters).where(eq(chapters.branchId, branchId));
  const have = new Map(existing.map((c) => [c.catalogId, c]));

  const toAdd = [...wanted].filter((id) => !have.has(id));
  const toRemove = existing.filter((c) => !wanted.has(c.catalogId));

  if (toAdd.length) {
    const entries = await db.select().from(chapterCatalog).where(inArray(chapterCatalog.id, toAdd));
    if (entries.length) await db.insert(chapters).values(
      entries.map((e) => ({
        branchId,
        catalogId: e.id,
        name: chapterDisplayName(e, branch.university),
        slug: slugify(e.code),
      })),
    );
  }
  if (toRemove.length) {
    const ids = toRemove.map((c) => c.id);
    const seats = await db.select().from(roleAssignments).where(and(eq(roleAssignments.scopeType, "chapter"), inArray(roleAssignments.scopeId, ids)));
    for (const seat of seats) await keepPastPosition(db, seat);
    await db.delete(roleAssignments).where(and(eq(roleAssignments.scopeType, "chapter"), inArray(roleAssignments.scopeId, ids)));
    await db.delete(chapters).where(inArray(chapters.id, ids));
  }
  await logActivity(db, {
    branchId,
    actorUserId: me.id,
    action: "chapters.updated",
    summary: `Chapters updated: ${toAdd.length} added, ${toRemove.length} removed`,
  });
  revalidatePath("/", "layout");
  return succeed(`Chapters saved (${wanted.size} active).`);
}

const chapterSchema = z.object({
  name: z.string().min(3).max(160),
  description: z.string().max(1000).optional().or(z.literal("")),
});

export async function updateChapter(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const chapterId = idOf(fd, "chapterId");
  const db = await getDb();
  const [ch] = await db.select().from(chapters).where(eq(chapters.id, chapterId)).limit(1);
  if (!ch) return fail("Chapter not found.");
  if (!canManageChapter(me, ch.branchId, ch.id)) return fail("Not allowed.");
  const merged = keepOthers(fd, chapterValues(ch));
  const parsed = chapterSchema.safeParse({ name: str(fd, "name"), description: str(fd, "description") });
  if (!parsed.success) return fromZod(parsed.error);
  await db
    .update(chapters)
    .set({ name: parsed.data.name, description: parsed.data.description || null, updatedAt: new Date() })
    .where(eq(chapters.id, chapterId));
  revalidatePath("/", "layout");
  return succeed(["Chapter updated.", mergeNote(merged, {})].filter(Boolean).join(" "));
}
