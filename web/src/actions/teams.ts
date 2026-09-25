"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { chapters, roleAssignments, teams } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, fromZod, optStr, str, succeed, type ActionState } from "@/lib/action-state";
import { CHIP_COLORS, type ChipColor } from "@/lib/constants";
import { branchRole, canManageBranch, canManageTeam, isChapterManager, ROLE_RANK } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { pickColor } from "@/lib/utils";

const teamSchema = z.object({
  name: z.string().min(2, "Give the team a name").max(80),
  description: z.string().max(500).optional().or(z.literal("")),
  color: z.enum(CHIP_COLORS).optional(),
});

export async function createTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const branchId = str(fd, "branchId");
  const chapterId = optStr(fd, "chapterId");
  const role = branchRole(me, branchId);
  if (!role || ROLE_RANK[role] < ROLE_RANK.manager) return fail("Only branch admins and chapter managers can create teams.");
  if (chapterId && !canManageBranch(me, branchId) && !isChapterManager(me, chapterId)) return fail("You can only create teams under your own chapter.");
  const parsed = teamSchema.safeParse({ name: str(fd, "name"), description: str(fd, "description"), color: optStr(fd, "color") ?? undefined });
  if (!parsed.success) return fromZod(parsed.error);

  const db = await getDb();
  if (chapterId) {
    const [ch] = await db.select({ id: chapters.id }).from(chapters).where(and(eq(chapters.id, chapterId), eq(chapters.branchId, branchId))).limit(1);
    if (!ch) return fail("Chapter not found.");
  }
  const [team] = await db
    .insert(teams)
    .values({
      branchId,
      chapterId,
      name: parsed.data.name,
      description: parsed.data.description || null,
      color: parsed.data.color ?? pickColor<ChipColor>(CHIP_COLORS, parsed.data.name),
    })
    .returning();
  const leadUserId = optStr(fd, "leadUserId");
  if (leadUserId) {
    await db
      .insert(roleAssignments)
      .values({ userId: leadUserId, scopeType: "team", scopeId: team.id, branchId, role: "lead", assignedById: me.id })
      .onConflictDoNothing();
  }
  await logActivity(db, { branchId, actorUserId: me.id, action: "team.created", entityType: "team", entityId: team.id, summary: `Team "${team.name}" created` });
  revalidatePath("/", "layout");
  const slug = str(fd, "branchSlug");
  if (slug) redirect(`/b/${slug}/teams/${team.id}`);
  return succeed("Team created.", { teamId: team.id });
}

export async function updateTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const teamId = str(fd, "teamId");
  const db = await getDb();
  const [team] = await db.select().from(teams).where(eq(teams.id, teamId)).limit(1);
  if (!team) return fail("Team not found.");
  if (!canManageTeam(me, team)) return fail("Not allowed.");
  const parsed = teamSchema.safeParse({ name: str(fd, "name"), description: str(fd, "description"), color: optStr(fd, "color") ?? undefined });
  if (!parsed.success) return fromZod(parsed.error);
  await db
    .update(teams)
    .set({ name: parsed.data.name, description: parsed.data.description || null, color: parsed.data.color ?? team.color, updatedAt: new Date() })
    .where(eq(teams.id, teamId));
  revalidatePath("/", "layout");
  return succeed("Team updated.");
}

export async function deleteTeam(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const teamId = str(fd, "teamId");
  const db = await getDb();
  const [team] = await db.select().from(teams).where(eq(teams.id, teamId)).limit(1);
  if (!team) return fail("Team not found.");
  if (!canManageBranch(me, team.branchId) && !(team.chapterId && isChapterManager(me, team.chapterId))) return fail("Not allowed.");
  if (team.kind === "event") return fail("Organizing committees are removed with their event.");
  await db.delete(roleAssignments).where(and(eq(roleAssignments.scopeType, "team"), eq(roleAssignments.scopeId, teamId)));
  await db.delete(teams).where(eq(teams.id, teamId));
  await logActivity(db, { branchId: team.branchId, actorUserId: me.id, action: "team.deleted", entityType: "team", entityId: teamId, summary: `Team "${team.name}" deleted` });
  revalidatePath("/", "layout");
  const slug = str(fd, "branchSlug");
  if (slug) redirect(`/b/${slug}/teams`);
  return succeed("Team deleted.");
}
