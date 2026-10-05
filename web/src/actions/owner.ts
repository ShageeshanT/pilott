"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { branchSubscriptions, events, ieeeMembers, roleAssignments, studentBranches, tasks, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { deleteClerkUser } from "@/lib/clerk-user";
import { fail, fromZod, optStr, str, succeed, type ActionState } from "@/lib/action-state";
import { hashPassword } from "@/lib/password";
import { slugify } from "@/lib/utils";
import { logActivity } from "@/lib/activity";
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
  websiteUrl: z.string().url("Enter a full URL").max(200).optional().or(z.literal("")),
  description: z.string().max(1000).optional().or(z.literal("")),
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
  let [user] = await db.select().from(users).where(eq(users.email, a.adminEmail)).limit(1);
  if (!user) {
    if (!a.adminPassword || a.adminPassword.length < 8) {
      return fail("New admin accounts need a temporary password of at least 8 characters.", { adminPassword: "At least 8 characters" });
    }
    if (!a.adminFirstName) return fail("Enter the admin's first name.", { adminFirstName: "Required" });
    const [branch] = await db.select().from(studentBranches).where(eq(studentBranches.id, branchId)).limit(1);
    [user] = await db
      .insert(users)
      .values({
        email: a.adminEmail,
        passwordHash: await hashPassword(a.adminPassword),
        firstName: a.adminFirstName,
        lastName: a.adminLastName || "",
        university: branch?.university ?? null,
      })
      .returning();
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
  return succeed(`${user.firstName} ${user.lastName || ""} is now on the SB ExCom.`.replace(/\s+\./, "."));
}

export async function addBranchAdmin(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const branchId = str(fd, "branchId");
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
  if (!me) return fail("Sign in first.");
  const branchId = str(fd, "branchId");
  if (!canManageBranch(me, branchId)) return fail("Not allowed.");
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
  const db = await getDb();
  const [dupe] = await db
    .select({ id: studentBranches.id })
    .from(studentBranches)
    .where(eq(studentBranches.slug, parsed.data.slug))
    .limit(1);
  if (dupe && dupe.id !== branchId) return fail("That slug is already used.", { slug: "Pick another" });
  const b = parsed.data;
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
      logoUrl: optStr(fd, "logoUrl"),
      updatedAt: new Date(),
    })
    .where(eq(studentBranches.id, branchId));
  await relinkRosterToBranches();
  revalidatePath("/", "layout");
  return succeed("Branch settings saved.", { slug: b.slug });
}

export async function deleteBranch(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me?.isOwner) return fail("Only the platform owner can delete branches.");
  const branchId = str(fd, "branchId");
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
  if (!me) return fail("Sign in first.");
  const branchId = str(fd, "branchId");
  const userId = str(fd, "userId");
  if (!canManageBranch(me, branchId)) return fail("Not allowed.");
  const db = await getDb();
  await db
    .update(roleAssignments)
    .set({ role: "volunteer", positionTitle: null, updatedAt: new Date() })
    .where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.scopeType, "branch"), eq(roleAssignments.scopeId, branchId)));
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
  const userId = str(fd, "userId");
  if (!userId) return fail("Pick a person.");
  if (userId === me.id) return fail("Use Delete account on your own profile page for that.");
  const db = await getDb();
  const [target] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!target) return fail("That account no longer exists.");
  if (target.isOwner) return fail("Another Student Branch account cannot be deleted from here.");
  const branchIds = [...new Set((await db.select({ branchId: roleAssignments.branchId }).from(roleAssignments).where(eq(roleAssignments.userId, userId))).map((r) => r.branchId).filter((x): x is string => !!x))];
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
