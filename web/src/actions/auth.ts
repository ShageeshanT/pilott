"use server";

import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { ieeeMembers, roleAssignments, studentBranches, users } from "@/db/schema";
import { createSession, destroySession, getCurrentUser, getSessionUser } from "@/lib/auth";
import { endClerkSession } from "@/lib/clerk-user";
import { safeNext } from "@/lib/safe-next";
import { fail, fromZod, str, type ActionState } from "@/lib/action-state";
import { hashPassword, verifyPassword } from "@/lib/password";
import { cleanMemberNumber } from "@/lib/csv";
import { handleAvailable, handleProblem, releaseStaleHandle } from "@/lib/handle";
import { logActivity } from "@/lib/activity";
import { applyRosterToUser, linkByConfirmedEmail, linkByMemberNumber } from "@/lib/roster";
import { checkEmailCode, emailCodesEnabled, issueEmailCode } from "@/lib/email-code";
import type { Db } from "@/db/client";

const signUpSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(60),
  lastName: z.string().min(1, "Last name is required").max(60),
  email: z.string().email("Enter a valid email").max(120),
  handle: z.string().max(30),
  password: z.string().min(8, "Use at least 8 characters").max(100),
  branchId: z.string().uuid("Choose your student branch"),
});

function isUniqueViolation(err: unknown) {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}

/**
 * Marks the address as confirmed, links the roster by it and announces the join in each branch
 * the person signed up to.
 */
async function confirmEmail(db: Db, user: { id: string; email: string; firstName: string; lastName: string }) {
  const now = new Date();
  await db.update(users).set({ emailVerifiedAt: now, updatedAt: now }).where(eq(users.id, user.id));
  const member = await linkByConfirmedEmail(db, user);
  const seats = await db
    .select({ branchId: roleAssignments.branchId })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.userId, user.id), eq(roleAssignments.scopeType, "branch")));
  for (const { branchId } of seats) {
    if (!branchId) continue;
    await logActivity(db, {
      branchId,
      actorUserId: user.id,
      action: "user.joined",
      entityType: "user",
      entityId: user.id,
      summary: `${user.firstName} ${user.lastName} joined the branch${member ? " (verified IEEE member)" : ""}`,
    });
  }
}

/**
 * Joining, step 1: name, IEEE email, username and a password. With EMAIL_CODES=on the account
 * starts unconfirmed: we email a 6-digit code, and nothing else opens up until it is typed in on
 * /verify-email. Otherwise the account is confirmed straight away.
 */
export async function signUp(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse({
    firstName: str(fd, "firstName"),
    lastName: str(fd, "lastName"),
    email: str(fd, "email").toLowerCase(),
    handle: str(fd, "handle").replace(/^@+/, "").toLowerCase(),
    password: str(fd, "password"),
    branchId: str(fd, "branchId"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const input = parsed.data;
  const problem = handleProblem(input.handle);
  if (problem) return fail("Please fix the highlighted fields.", { handle: problem });

  const db = await getDb();
  const [branch] = await db.select().from(studentBranches).where(eq(studentBranches.id, input.branchId)).limit(1);
  if (!branch) return fail("That student branch no longer exists.", { branchId: "Pick another branch" });

  const [existing] = await db
    .select({ id: users.id, verified: users.emailVerifiedAt, isOwner: users.isOwner })
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);
  if (existing && (existing.verified || existing.isOwner)) {
    return fail("An account with this email already exists.", { email: "Already registered. Sign in instead." });
  }
  // Someone started with this address but never confirmed it. Whoever can read the inbox wins,
  // so that attempt, and any session on it, is replaced.
  if (existing) await db.delete(users).where(and(eq(users.id, existing.id), isNull(users.emailVerifiedAt)));

  if (!(await handleAvailable(db, input.handle))) return fail("That username is taken.", { handle: "Taken. Try another." });
  await releaseStaleHandle(db, input.handle);

  let userId: string;
  try {
    const [user] = await db
      .insert(users)
      .values({
        email: input.email,
        passwordHash: await hashPassword(input.password),
        firstName: input.firstName,
        lastName: input.lastName,
        handle: input.handle,
        university: branch.university,
      })
      .returning({ id: users.id });
    userId = user.id;
  } catch (err) {
    if (isUniqueViolation(err)) return fail("That email or username was taken a moment ago. Try another.");
    throw err;
  }
  // Remembers which branch they are joining; it only opens once the email is confirmed.
  await db.insert(roleAssignments).values({ userId, scopeType: "branch", scopeId: branch.id, branchId: branch.id, role: "volunteer" });

  await createSession(userId);
  if (!emailCodesEnabled()) {
    await confirmEmail(db, { id: userId, email: input.email, firstName: input.firstName, lastName: input.lastName });
    redirect("/welcome");
  }
  const sent = await issueEmailCode(db, { id: userId, email: input.email, firstName: input.firstName });
  redirect(sent.ok ? "/verify-email" : "/verify-email?unsent=1");
}

const codeMessages = {
  expired: "That code has expired. Send yourself a new one.",
  locked: "Too many wrong tries. Send yourself a new code.",
  missing: "There's no active code. Send yourself a new one.",
} as const;

/** Joining, step 2: the 6-digit code from the email. On success the roster is checked by that email. */
export async function verifyEmail(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getSessionUser();
  if (!me) redirect("/login?next=/verify-email");
  if (me.emailVerifiedAt) redirect("/welcome");
  const code = str(fd, "code").replace(/\D/g, "");
  if (code.length !== 6) return fail("Enter the 6-digit code from the email.", { code: "6 digits" });

  const db = await getDb();
  const result = await checkEmailCode(db, me, code);
  if (!result.ok) {
    const message = result.reason === "wrong" ? `That code isn't right. ${result.left} ${result.left === 1 ? "try" : "tries"} left.` : codeMessages[result.reason];
    return fail(message, { code: message });
  }

  // Only now is the address known to be theirs, so only now can it vouch for IEEE membership.
  await confirmEmail(db, me);
  redirect("/welcome");
}

export async function resendEmailCode(): Promise<ActionState> {
  const me = await getSessionUser();
  if (!me) redirect("/login?next=/verify-email");
  if (me.emailVerifiedAt) redirect("/welcome");
  const db = await getDb();
  const sent = await issueEmailCode(db, me);
  if (sent.ok) return { ok: true, message: `New code sent to ${me.email}.`, data: { sentAt: String(Date.now()) } };
  if (sent.reason === "cooldown") return fail(`You can ask for another code in ${sent.waitSeconds}s.`);
  if (sent.reason === "limit") return fail("That's a lot of codes. Try again in an hour.");
  return fail("We couldn't send the email just now. Try again in a minute.");
}

/** "Wrong email?" on the verify page: drop the unconfirmed account and go back to sign-up. */
export async function startOver() {
  const me = await getSessionUser();
  if (me && !me.emailVerifiedAt && !me.isOwner) {
    const db = await getDb();
    await db.delete(users).where(and(eq(users.id, me.id), isNull(users.emailVerifiedAt)));
  }
  await destroySession();
  redirect("/signup");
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
  if (!user?.passwordHash || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return fail("Email or password is incorrect.");
  }
  await createSession(user.id);
  if (!user.emailVerifiedAt && !emailCodesEnabled()) {
    // Signed up while codes were switched on and never confirmed; codes are off now.
    await confirmEmail(db, user);
    redirect("/welcome");
  }
  if (!user.emailVerifiedAt) {
    // Came back before confirming: make sure a live code is waiting in their inbox.
    await issueEmailCode(db, user, { onlyIfNone: true });
    redirect("/verify-email");
  }
  redirect(safeNext(str(fd, "next")));
}

export async function signOut() {
  await endClerkSession();
  await destroySession();
  redirect("/");
}

const linkMessages = {
  "not-found": "That number isn't on the SLIIT roster yet. We saved it and will match you after the next roster update.",
  "other-email": "IEEE has that number under a different email address, so we can't link it automatically. A branch officer can check it for you.",
  taken: "That membership is already linked to another account. Ask a branch officer if that looks wrong.",
} as const;

/** Welcome step: link the IEEE member number the person typed, when the roster agrees. */
export async function linkMemberNumber(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  if (me.ieeeMemberId) return { ok: true, message: "You're already verified." };
  const memberNumber = cleanMemberNumber(str(fd, "memberNumber"));
  if (!memberNumber) return fail("Enter your IEEE member number.", { memberNumber: "Required" });
  if (memberNumber.length > 20) return fail("That doesn't look like a member number.", { memberNumber: "Too long" });
  const db = await getDb();
  const result = await linkByMemberNumber(db, me, memberNumber);
  if (result.status !== "linked") return fail(linkMessages[result.status], { memberNumber: linkMessages[result.status] });
  revalidatePath("/", "layout");
  return { ok: true, message: result.member.status === "active" ? "Verified. Your membership is paid up." : "Verified as an IEEE member." };
}

/** Re-run IEEE verification for the signed-in user (e.g. after a new roster import). */
export async function reverifyMembership(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const memberNumber = cleanMemberNumber(str(fd, "memberNumber") || me.ieeeMemberNumber || "");
  const db = await getDb();
  if (memberNumber) {
    const result = await linkByMemberNumber(db, me, memberNumber);
    if (result.status !== "linked") return fail(linkMessages[result.status]);
  } else {
    const [m] = await db.select().from(ieeeMembers).where(eq(ieeeMembers.email, me.email.toLowerCase())).limit(1);
    if (!m) return fail("Enter your IEEE member number. We could not find your email in the roster.", { memberNumber: "Required" });
    const [conflict] = await db.select({ id: users.id }).from(users).where(eq(users.ieeeMemberId, m.id)).limit(1);
    if (conflict && conflict.id !== me.id) return fail(linkMessages.taken);
    await applyRosterToUser(db, me.id, m);
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Verified as an IEEE member." };
}
