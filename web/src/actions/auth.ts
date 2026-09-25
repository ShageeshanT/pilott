"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { ieeeMembers, roleAssignments, studentBranches, users } from "@/db/schema";
import { createSession, destroySession, getCurrentUser } from "@/lib/auth";
import { fail, fromZod, str, type ActionState } from "@/lib/action-state";
import { hashPassword, verifyPassword } from "@/lib/password";
import { cleanMemberNumber } from "@/lib/csv";
import { suggestHandle } from "@/lib/handle";
import { logActivity } from "@/lib/activity";
import { applyRosterToUser } from "@/lib/roster";

const signUpSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(60),
  lastName: z.string().min(1, "Last name is required").max(60),
  email: z.string().email("Enter a valid email").max(120),
  password: z.string().min(8, "Use at least 8 characters").max(100),
  memberNumber: z.string().max(20).optional().or(z.literal("")),
  branchId: z.string().uuid("Choose your student branch"),
});

export async function signUp(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse({
    firstName: str(fd, "firstName"),
    lastName: str(fd, "lastName"),
    email: str(fd, "email").toLowerCase(),
    password: str(fd, "password"),
    memberNumber: str(fd, "memberNumber"),
    branchId: str(fd, "branchId"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const input = parsed.data;
  const db = await getDb();

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).limit(1);
  if (existing) return fail("An account with this email already exists.", { email: "Already registered" });

  const [branch] = await db.select().from(studentBranches).where(eq(studentBranches.id, input.branchId)).limit(1);
  if (!branch) return fail("That student branch no longer exists.", { branchId: "Pick another branch" });

  // Automatic IEEE verification: match by member number + email, or by email alone when the
  // number was left blank (the roster email is authoritative either way).
  const memberNumber = cleanMemberNumber(input.memberNumber);
  let member: typeof ieeeMembers.$inferSelect | null = null;
  let note = "";
  if (memberNumber) {
    const [m] = await db.select().from(ieeeMembers).where(eq(ieeeMembers.memberNumber, memberNumber)).limit(1);
    if (m && m.email && m.email.toLowerCase() === input.email) member = m;
    else if (m) note = "Member number found, but the email does not match the IEEE roster. Sign up with the email on your IEEE account, or ask your branch admin.";
    else note = "Member number not found in the current roster. We will re-check after the next roster update.";
  } else {
    const [m] = await db.select().from(ieeeMembers).where(eq(ieeeMembers.email, input.email)).limit(1);
    if (m) member = m;
  }
  if (member) {
    const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.ieeeMemberId, member.id)).limit(1);
    if (taken) {
      member = null;
      note = "That IEEE membership is already linked to another account.";
    }
  }

  const handle = await suggestHandle(db, input.firstName, input.lastName);
  const [user] = await db
    .insert(users)
    .values({
      email: input.email,
      passwordHash: await hashPassword(input.password),
      firstName: input.firstName,
      lastName: input.lastName,
      handle,
      university: branch.university,
      ieeeMemberNumber: memberNumber || member?.memberNumber || null,
    })
    .returning();
  if (member) await applyRosterToUser(db, user.id, member);

  await db.insert(roleAssignments).values({
    userId: user.id,
    scopeType: "branch",
    scopeId: branch.id,
    branchId: branch.id,
    role: "volunteer",
  });
  await logActivity(db, {
    branchId: branch.id,
    actorUserId: user.id,
    action: "user.joined",
    entityType: "user",
    entityId: user.id,
    summary: `${user.firstName} ${user.lastName} joined the branch${member ? " (verified IEEE member)" : ""}`,
  });

  await createSession(user.id);
  redirect(note && !member ? `/profile?notice=${encodeURIComponent(note)}` : `/b/${branch.slug}?welcome=1`);
}

const signInSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

export async function signIn(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse({ email: str(fd, "email").toLowerCase(), password: str(fd, "password") });
  if (!parsed.success) return fromZod(parsed.error);
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return fail("Email or password is incorrect.");
  }
  await createSession(user.id);
  const next = str(fd, "next");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function signOut() {
  await destroySession();
  redirect("/");
}

/** Re-run IEEE verification for the signed-in user (e.g. after a new roster import). */
export async function reverifyMembership(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const memberNumber = cleanMemberNumber(str(fd, "memberNumber") || me.ieeeMemberNumber || "");
  const db = await getDb();
  let m: typeof ieeeMembers.$inferSelect | undefined;
  if (memberNumber) {
    [m] = await db.select().from(ieeeMembers).where(eq(ieeeMembers.memberNumber, memberNumber)).limit(1);
    if (!m) {
      await db.update(users).set({ ieeeMemberNumber: memberNumber, updatedAt: new Date() }).where(eq(users.id, me.id));
      return fail("That member number is not in the current roster yet. Saved; we will re-check after the next import.");
    }
    if (!m.email || m.email.toLowerCase() !== me.email.toLowerCase()) {
      await db.update(users).set({ ieeeMemberNumber: memberNumber, updatedAt: new Date() }).where(eq(users.id, me.id));
      return fail("Member number found, but the roster email differs from your account email.");
    }
  } else {
    [m] = await db.select().from(ieeeMembers).where(eq(ieeeMembers.email, me.email.toLowerCase())).limit(1);
    if (!m) return fail("Enter your IEEE member number. We could not find your email in the roster.", { memberNumber: "Required" });
  }
  const [conflict] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.ieeeMemberId, m.id)))
    .limit(1);
  if (conflict && conflict.id !== me.id) return fail("This member number is already linked to another account.");
  await applyRosterToUser(db, me.id, m);
  const { revalidatePath } = await import("next/cache");
  revalidatePath("/", "layout");
  return { ok: true, message: "Verified as an IEEE member." };
}
