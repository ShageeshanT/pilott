"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { branchSubscriptions, events, ieeeMembers, roleAssignments, studentBranches, tasks, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { deleteLoginOf, sendPasswordLink } from "@/lib/amplify-auth";
import { amplifyAuthEnabled } from "@/lib/auth-mode";
import { deleteClerkUser } from "@/lib/clerk-user";
import { fail, fromZod, idOf, SIGNED_OUT, str, succeed, type ActionState } from "@/lib/action-state";
import { branchValues, keepOthers, mergeNote } from "@/lib/form-values";
import { hashPassword } from "@/lib/password";
import { slugify } from "@/lib/utils";
import { logActivity } from "@/lib/activity";
import { hasGivenSeat, keepPastPosition } from "@/lib/membership";
import { canManageBranch } from "@/lib/permissions";
import { relinkRosterToBranches } from "@/lib/roster";

const branchSchema = z.object({
  name: z.string().min(3, "Give the branch a name").max(120),
  slug: z
    .string()
    .min(2, "Slug is too short")
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes only"),
  university: z.string().max(120).optional().or(z.literal("")),
  ieeeCode: z.string().max(20).optional().or(z.literal("")),
  registryMatch: z.string().max(300).optional().or(z.literal("")),
  websiteUrl: z.string().url("Enter a full link, starting with https://").regex(/^https?:\/\//i, "Enter a full link, starting with https://").max(200).optional().or(z.literal("")),
  description: z.string().max(1000).optional().or(z.literal("")),
});

/** How the branch counts volunteering. Only on the settings form; a new branch starts with the defaults. */
const rulesSchema = z.object({
  hoursGoal: z.coerce.number({ error: "Enter a whole number" }).int("Whole hours").min(1, "At least 1 hour").max(1000, "Up to 1000 hours"),
  maxActiveEvents: z.coerce.number({ error: "Enter a whole number" }).int("A whole number").min(0, "0 means no limit").max(50, "Up to 50"),
  yearStartMonth: z.coerce.number().int().min(1).max(12),
  logoUrl: z.string().url("Enter a full link, starting with https://").regex(/^https:\/\//i, "Enter a full link, starting with https://").max(500).optional().or(z.literal("")),
});

const adminSchema = z.object({
  adminEmail: z.string().email("Enter the admin's email"),
  adminFirstName: z.string().max(60).optional().or(z.literal("")),
  adminLastName: z.string().max(60).optional().or(z.literal("")),
  adminPassword: z.string().max(100).optional().or(z.literal("")),
  positionTitle: z.string().max(80).optional().or(z.literal("")),
});

export async function createBranch(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me?.isOwner) return fail("Only the platform owner can create branches.");

  const name = str(fd, "name");
  const parsed = branchSchema.safeParse({
    name,
    slug: str(fd, "slug") || slugify(name),
    university: str(fd, "university"),
    ieeeCode: str(fd, "ieeeCode"),
    registryMatch: str(fd, "registryMatch"),
    websiteUrl: str(fd, "websiteUrl"),
    description: str(fd, "description"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const adminParsed = adminSchema.safeParse({
    adminEmail: str(fd, "adminEmail").toLowerCase(),
    adminFirstName: str(fd, "adminFirstName"),
    adminLastName: str(fd, "adminLastName"),
    adminPassword: str(fd, "adminPassword"),
    positionTitle: str(fd, "positionTitle"),
  });
  if (!adminParsed.success) return fromZod(adminParsed.error);

  const db = await getDb();
  const [dupe] = await db.select({ id: studentBranches.id }).from(studentBranches).where(eq(studentBranches.slug, parsed.data.slug)).limit(1);
  if (dupe) return fail("That slug is already used.", { slug: "Pick another" });

  const b = parsed.data;
  const [branch] = await db
    .insert(studentBranches)
    .values({
      name: b.name,
      slug: b.slug,
      university: b.university || null,
      ieeeCode: b.ieeeCode || null,
      registryMatch: b.registryMatch || null,
      websiteUrl: b.websiteUrl || null,
      description: b.description || null,
    })
    .returning();

  const result = await ensureBranchAdmin(branch.id, adminParsed.data, me.id);
  if (!result?.ok) return result ?? fail("Could not set up the branch admin.");

  await relinkRosterToBranches();
  await logActivity(db, { branchId: branch.id, actorUserId: me.id, action: "branch.created", entityType: "branch", entityId: branch.id, summary: `Branch "${branch.name}" was created` });
  revalidatePath("/", "layout");
  redirect(`/owner/branches/${branch.id}`);
}

/** Creates an account if needed and gives it a seat on the SB ExCom. Shared by the owner and branch flows. */
async function ensureBranchAdmin(
  branchId: string,
  a: z.infer<typeof adminSchema>,
  actorId: string,
): Promise<ActionState> {
  const db = await getDb();
  const [found] = await db.select().from(users).where(eq(users.email, a.adminEmail)).limit(1);
  // Someone typed this address into the sign-up form but never proved it is theirs. Handing that
  // account a seat could put a stranger on the ExCom, so it is replaced by a new one.
  const unproven = !!found && !found.isOwner && !found.emailVerifiedAt && !(await hasGivenSeat(db, found.id));
  let user = unproven ? undefined : found;
  let emailed: boolean | null = null;
  if (user?.isOwner) return fail("The Student Branch account sits above the ExCom; it does not take a seat.", { adminEmail: "Pick someone else" });
  if (!user) {
    // On Amplify they get a link to choose their own password; elsewhere the officer hands them one.
    const byLink = amplifyAuthEnabled();
    if (!byLink && (!a.adminPassword || a.adminPassword.length < 8)) {
      return fail("New admin accounts need a temporary password of at least 8 characters.", { adminPassword: "At least 8 characters" });
    }
    if (!a.adminFirstName) return fail("Enter the admin's first name.", { adminFirstName: "Required" });
    const [branch] = await db.select().from(studentBranches).where(eq(studentBranches.id, branchId)).limit(1);
    if (unproven) await db.delete(users).where(and(eq(users.id, found.id), isNull(users.emailVerifiedAt)));
    [user] = await db
      .insert(users)
      .values({
        email: a.adminEmail,
        passwordHash: byLink || !a.adminPassword ? null : await hashPassword(a.adminPassword),
        firstName: a.adminFirstName,
        lastName: a.adminLastName || "",
        university: branch?.university ?? null,
      })
      .returning();
    if (byLink) emailed = (await sendPasswordLink(db, user.email, `${user.firstName} ${user.lastName}`)).ok;
  }
  await db
    .insert(roleAssignments)
    .values({
      userId: user.id,
      scopeType: "branch",
      scopeId: branchId,
      branchId,
      role: "excom",
      positionTitle: a.positionTitle || "Executive Committee Member",
      assignedById: actorId,
    })
    .onConflictDoUpdate({
      target: [roleAssignments.userId, roleAssignments.scopeType, roleAssignments.scopeId],
      set: { role: "excom", positionTitle: a.positionTitle || "Executive Committee Member", assignedById: actorId, updatedAt: new Date() },
    });
  await logActivity(db, {
    branchId,
    actorUserId: actorId,
    action: "role.sb_excom",
    entityType: "user",
    entityId: user.id,
    summary: `${user.firstName} ${user.lastName} joined the SB ExCom${a.positionTitle ? ` as ${a.positionTitle}` : ""}`,
  });
  const joined = `${user.firstName} ${user.lastName || ""}`.trim();
  if (emailed) return succeed(`${joined} is now on the SB ExCom. We emailed them a link to choose a password.`);
  if (emailed === false) return succeed(`${joined} is now on the SB ExCom, but the email didn't go out. Ask them to use "Forgot password?" on the sign-in page.`);
  return succeed(`${joined} is now on the SB ExCom.`);
}

export async function addBranchAdmin(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  if (!canManageBranch(me, branchId)) return fail("Not allowed.");
  const parsed = adminSchema.safeParse({
    adminEmail: str(fd, "adminEmail").toLowerCase(),
    adminFirstName: str(fd, "adminFirstName"),
    adminLastName: str(fd, "adminLastName"),
    adminPassword: str(fd, "adminPassword"),
    positionTitle: str(fd, "positionTitle"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const res = await ensureBranchAdmin(branchId, parsed.data, me.id);
  revalidatePath("/", "layout");
  return res;
}

export async function updateBranch(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  if (!canManageBranch(me, branchId)) return fail("Not allowed.");
  const db = await getDb();
  const [before] = await db.select().from(studentBranches).where(eq(studentBranches.id, branchId)).limit(1);
  if (!before) return fail("Branch not found.");
  const merged = keepOthers(fd, branchValues(before));
  const parsed = branchSchema.safeParse({
    name: str(fd, "name"),
    slug: str(fd, "slug"),
    university: str(fd, "university"),
    ieeeCode: str(fd, "ieeeCode"),
    registryMatch: str(fd, "registryMatch"),
    websiteUrl: str(fd, "websiteUrl"),
    description: str(fd, "description"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const rules = rulesSchema.safeParse({ hoursGoal: str(fd, "hoursGoal"), maxActiveEvents: str(fd, "maxActiveEvents"), yearStartMonth: str(fd, "yearStartMonth"), logoUrl: str(fd, "logoUrl") });
  if (!rules.success) return fromZod(rules.error);
  const [dupe] = await db
    .select({ id: studentBranches.id })
    .from(studentBranches)
    .where(eq(studentBranches.slug, parsed.data.slug))
    .limit(1);
  if (dupe && dupe.id !== branchId) return fail("That slug is already used.", { slug: "Pick another" });
  const b = parsed.data;
  if (b.slug !== before.slug && fd.get("slugSure") !== "on") return fail("Links people already have would stop working. Tick the box under the address to change it anyway.", { slug: "Tick the box below to confirm" });
  await db
    .update(studentBranches)
    .set({
      name: b.name,
      slug: b.slug,
      university: b.university || null,
      ieeeCode: b.ieeeCode || null,
      registryMatch: b.registryMatch || null,
      websiteUrl: b.websiteUrl || null,
      description: b.description || null,
      logoUrl: rules.data.logoUrl || null,
      hoursGoal: rules.data.hoursGoal,
      maxActiveEvents: rules.data.maxActiveEvents,
      yearStartMonth: rules.data.yearStartMonth,
      updatedAt: new Date(),
    })
    .where(eq(studentBranches.id, branchId));
  await relinkRosterToBranches();
  revalidatePath("/", "layout");
  // The page they are on is at the old address, which has just stopped existing.
  if (before.slug !== b.slug || merged.kept.includes("slug")) redirect(`/b/${b.slug}/settings`);
  return succeed(["Branch settings saved.", mergeNote(merged, { slug: "address", ieeeCode: "branch code", registryMatch: "roster names", websiteUrl: "website", logoUrl: "logo", hoursGoal: "hours goal", maxActiveEvents: "event limit", yearStartMonth: "start of the year" })].filter(Boolean).join(" "));
}

export async function deleteBranch(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me?.isOwner) return fail("Only the platform owner can delete branches.");
  const branchId = idOf(fd, "branchId");
  const db = await getDb();
  await db.update(ieeeMembers).set({ branchId: null }).where(eq(ieeeMembers.branchId, branchId));
  // The subscription row refers to the branch (on delete restrict), so it goes first.
  await db.delete(branchSubscriptions).where(eq(branchSubscriptions.branchId, branchId));
  await db.delete(studentBranches).where(eq(studentBranches.id, branchId));
  revalidatePath("/", "layout");
  redirect("/owner/branches");
}

/** Drops an SB ExCom seat; used from the owner's branch detail page. */
export async function removeBranchAdmin(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  const userId = idOf(fd, "userId");
  if (!canManageBranch(me, branchId)) return fail("Not allowed.");
  if (userId === me.id) return fail("You cannot remove your own ExCom seat.");
  const db = await getDb();
  const [seat] = userId
    ? await db
        .select()
        .from(roleAssignments)
        .where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.scopeType, "branch"), eq(roleAssignments.scopeId, branchId), eq(roleAssignments.role, "excom")))
        .limit(1)
    : [];
  if (!seat) return fail("They are not on the ExCom.");
  await keepPastPosition(db, seat);
  await db.update(roleAssignments).set({ role: "volunteer", positionTitle: null, termStart: null, termEnd: null, updatedAt: new Date() }).where(eq(roleAssignments.id, seat.id));
  revalidatePath("/", "layout");
  return succeed("ExCom seat removed. They stay in the branch as a volunteer.");
}

/**
 * The Student Branch account can delete any other account outright (demo accounts, duplicates,
 * people who left). Their events and tasks stay, unassigned; sessions, seats and photo go with them.
 */
export async function deleteUserAccount(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me?.isOwner) return fail("Only the Student Branch account can delete accounts.");
  const userId = idOf(fd, "userId");
  if (!userId) return fail("Pick a person.");
  if (userId === me.id) return fail("Use Delete account on your own profile page for that.");
  const db = await getDb();
  const [target] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!target) return fail("That account no longer exists.");
  if (target.isOwner) return fail("Another Student Branch account cannot be deleted from here.");
  const branchIds = [...new Set((await db.select({ branchId: roleAssignments.branchId }).from(roleAssignments).where(eq(roleAssignments.userId, userId))).map((r) => r.branchId).filter((x): x is string => !!x))];
  // The login goes first: if it stayed, the person could sign straight back in to an empty account.
  if (!(await deleteLoginOf(db, target))) return fail("Their login could not be removed just now. Try again in a minute.");
  await db.update(events).set({ leadUserId: null }).where(eq(events.leadUserId, userId));
  await db.update(tasks).set({ assigneeUserId: null }).where(eq(tasks.assigneeUserId, userId));
  await db.delete(users).where(eq(users.id, userId));
  await deleteClerkUser(target.clerkUserId);
  const name = `${target.firstName} ${target.lastName}`.trim();
  for (const branchId of branchIds) {
    await logActivity(db, { branchId, actorUserId: me.id, action: "user.deleted", entityType: "user", entityId: userId, summary: `${name}'s account was deleted` });
  }
  revalidatePath("/", "layout");
  return succeed(`${name}'s account was deleted.`);
}
