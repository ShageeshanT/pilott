"use server";

import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, type Db } from "@/db/client";
import { chapters, events, roleAssignments, teams } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, fromZod, idOf, optStr, SIGNED_OUT, str, succeed, type ActionState } from "@/lib/action-state";
import { CHIP_COLORS, type ChipColor } from "@/lib/constants";
import { withChapters, withTeamChapters } from "@/lib/event-chapters";
import { eventIsClosed } from "@/lib/event-committee";
import { keepOthers, mergeNote, teamValues } from "@/lib/form-values";
import { inBranch, keepPastPosition } from "@/lib/membership";
import { notify } from "@/lib/notify";
import { branchRank, canManageBranch, canManageEvent, canManageTeam, isChapterExcom, isMoneyTeam, RANK } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { pickColor } from "@/lib/utils";

const teamSchema = z.object({
  name: z.string().min(2, "Give the team a name").max(80),
  description: z.string().max(500).optional().or(z.literal("")),
  color: z.enum(CHIP_COLORS).optional(),
});

/** Another team with this name in the same place: the same event, or the same chapter or branch for a standing one. */
async function nameTaken(db: Db, team: { id?: string; branchId: string; chapterId: string | null; eventId: string | null }, name: string) {
  const place = team.eventId ? eq(teams.eventId, team.eventId) : and(isNull(teams.eventId), team.chapterId ? eq(teams.chapterId, team.chapterId) : isNull(teams.chapterId));
  const [same] = await db
    .select({ name: teams.name })
    .from(teams)
    .where(and(eq(teams.branchId, team.branchId), place, sql`lower(${teams.name}) = ${name.trim().toLowerCase()}`, team.id ? ne(teams.id, team.id) : undefined))
    .limit(1);
  return same ? `There is already a team called "${same.name}" here.` : null;
}

export async function createTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  const eventId = (idOf(fd, "eventId") || null);
  let chapterId = (idOf(fd, "chapterId") || null);
  const parsed = teamSchema.safeParse({ name: str(fd, "name"), description: str(fd, "description"), color: optStr(fd, "color") ?? undefined });
  if (!parsed.success) return fromZod(parsed.error);

  const db = await getDb();
  if (eventId) {
    // A team under an event (Publicity, Logistics, …): the event committee sets these up.
    const [ev] = await db.select().from(events).where(and(eq(events.id, eventId), eq(events.branchId, branchId))).limit(1);
    if (!ev) return fail("Event not found.");
    if (!canManageEvent(me, await withChapters(db, ev))) return fail("Only the event committee or the ExCom above it can add teams to this event.");
    if (ev.closedAt) return fail("This event is closed.");
    chapterId = ev.chapterId;
  } else {
    if (branchRank(me, branchId) < RANK.chapterExcom) return fail("Only the SB ExCom and chapter ExCom can create standing teams.");
    if (chapterId && !canManageBranch(me, branchId) && !isChapterExcom(me, chapterId)) return fail("You can only create teams under your own chapter.");
    if (chapterId) {
      const [ch] = await db.select({ id: chapters.id }).from(chapters).where(and(eq(chapters.id, chapterId), eq(chapters.branchId, branchId))).limit(1);
      if (!ch) return fail("Chapter not found.");
    }
  }
  const leadUserId = idOf(fd, "leadUserId") || null;
  if (leadUserId && !(await inBranch(db, leadUserId, branchId))) return fail("The lead has to be someone in this branch.", { leadUserId: "Pick again" });
  const twin = await nameTaken(db, { branchId, chapterId, eventId }, parsed.data.name);
  if (twin) return fail(twin, { name: twin });
  const [team] = await db
    .insert(teams)
    .values({
      branchId,
      chapterId,
      eventId,
      kind: eventId ? "event" : "standing",
      name: parsed.data.name,
      description: parsed.data.description || null,
      color: parsed.data.color ?? pickColor<ChipColor>(CHIP_COLORS, parsed.data.name),
    })
    .returning();
  if (leadUserId) {
    await db
      .insert(roleAssignments)
      .values({ userId: leadUserId, scopeType: "team", scopeId: team.id, branchId, role: "lead", assignedById: me.id })
      .onConflictDoNothing();
    await notify(db, [leadUserId], { branchId, kind: "role", title: `You lead the ${team.name} team`, path: `/teams/${team.id}` }, me.id);
  }
  await logActivity(db, { branchId, actorUserId: me.id, action: "team.created", entityType: "team", entityId: team.id, summary: `Team "${team.name}" created` });
  revalidatePath("/", "layout");
  const slug = str(fd, "branchSlug");
  if (slug && !eventId) redirect(`/b/${slug}/teams/${team.id}`);
  return succeed(`Team "${team.name}" created.`, { teamId: team.id });
}

export async function updateTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const teamId = idOf(fd, "teamId");
  const db = await getDb();
  const [team] = await db.select().from(teams).where(eq(teams.id, teamId)).limit(1);
  if (!team) return fail("Team not found.");
  if (!canManageTeam(me, await withTeamChapters(db, team))) return fail("Not allowed.");
  const merged = keepOthers(fd, teamValues(team));
  const parsed = teamSchema.safeParse({ name: str(fd, "name"), description: str(fd, "description"), color: optStr(fd, "color") ?? undefined });
  if (!parsed.success) return fromZod(parsed.error);
  if (team.eventId && isMoneyTeam(parsed.data.name) !== isMoneyTeam(team.name)) {
    const [ev] = await db.select().from(events).where(eq(events.id, team.eventId)).limit(1);
    if (!ev || !canManageEvent(me, await withChapters(db, ev))) {
      const why = "The finance team sees the budget, so only the event committee can name it.";
      return fail(why, { name: why });
    }
  }
  const twin = parsed.data.name === team.name ? null : await nameTaken(db, team, parsed.data.name);
  if (twin) return fail(twin, { name: twin });
  await db
    .update(teams)
    .set({ name: parsed.data.name, description: parsed.data.description || null, color: parsed.data.color ?? team.color, updatedAt: new Date() })
    .where(eq(teams.id, teamId));
  revalidatePath("/", "layout");
  return succeed(["Team updated.", mergeNote(merged, { color: "colour" })].filter(Boolean).join(" "));
}

export async function deleteTeam(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const teamId = idOf(fd, "teamId");
  const db = await getDb();
  const [team] = await db.select().from(teams).where(eq(teams.id, teamId)).limit(1);
  if (!team) return fail("Team not found.");
  if (team.eventId) {
    const [ev] = await db.select().from(events).where(eq(events.id, team.eventId)).limit(1);
    if (!ev || !canManageEvent(me, await withChapters(db, ev))) return fail("Not allowed.");
  } else if (!canManageBranch(me, team.branchId) && !(team.chapterId && isChapterExcom(me, team.chapterId))) {
    return fail("Not allowed.");
  }
  if (await eventIsClosed(db, team.eventId)) return fail("This event is closed and people's records depend on it.");
  const leads = await db.select().from(roleAssignments).where(and(eq(roleAssignments.scopeType, "team"), eq(roleAssignments.scopeId, teamId), eq(roleAssignments.role, "lead")));
  for (const seat of leads) await keepPastPosition(db, seat);
  await db.delete(roleAssignments).where(and(eq(roleAssignments.scopeType, "team"), eq(roleAssignments.scopeId, teamId)));
  await db.delete(teams).where(eq(teams.id, teamId));
  await logActivity(db, { branchId: team.branchId, actorUserId: me.id, action: "team.deleted", entityType: "team", entityId: teamId, summary: `Team "${team.name}" deleted` });
  revalidatePath("/", "layout");
  const slug = str(fd, "branchSlug");
  if (slug) redirect(team.eventId ? `/b/${slug}/events/${team.eventId}` : `/b/${slug}/teams`);
  return succeed("Team deleted.");
}
