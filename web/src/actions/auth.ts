"use server";

import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { removalState } from "@/data/rejoin";
import { getDb } from "@/db/client";
import { ieeeMembers, passwordLinks, roleAssignments, sessions, studentBranches, users } from "@/db/schema";
import { createSession, destroySession, getCurrentUser, getSessionUser } from "@/lib/auth";
import { accountForAuthPerson, authMessage, authPersonByEmail, checkAuthPassword, confirmAuthPerson, emailOfLink, sendPasswordLink, spendResetToken } from "@/lib/amplify-auth";
import { amplifyAuthEnabled } from "@/lib/auth-mode";
import { endClerkSession } from "@/lib/clerk-user";
import { confirmEmail } from "@/lib/confirm-email";
import { hasGivenSeat } from "@/lib/membership";
import { clearTries, mayEmailLink, mayTry } from "@/lib/sign-in-limit";
import { safeNext } from "@/lib/safe-next";
import { fail, fromZod, idOf, SIGNED_OUT, str, type ActionState } from "@/lib/action-state";
import { hashPassword, verifyPassword } from "@/lib/password";
import { cleanMemberNumber } from "@/lib/csv";
import { handleAvailable, handleProblem, releaseStaleHandle } from "@/lib/handle";
import { claimPastVolunteering } from "@/lib/past-volunteering";
import { applyRosterToUser, linkByMemberNumber } from "@/lib/roster";
import { checkEmailCode, emailCodesEnabled, issueEmailCode } from "@/lib/email-code";

const signUpSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(60),
  lastName: z.string().min(1, "Last name is required").max(60),
  email: z.string().email("Enter a valid email").max(120),
  handle: z.string().max(30),
  // Null on Amplify, where the password is chosen through the emailed link.
  password: z.string().min(8, "Use at least 8 characters").max(100).nullable(),
  branchId: z.string().uuid("Choose your student branch"),
});

const TOO_MANY_LINKS = "Too many links asked for. Wait an hour, or look for the last one in your inbox and spam.";

function isUniqueViolation(err: unknown) {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}

/**
 * Joining, step 1: name, IEEE email, username and a password. With EMAIL_CODES=on the account
 * starts unconfirmed: we email a 6-digit code, and nothing else opens up until it is typed in on
 * /verify-email. On Amplify the form asks for no password and opens no session: we email a link, and
 * the person who reads that inbox chooses the password. Otherwise the account is confirmed at once.
 */
export async function signUp(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const amplify = amplifyAuthEnabled();
  const parsed = signUpSchema.safeParse({
    firstName: str(fd, "firstName"),
    lastName: str(fd, "lastName"),
    email: str(fd, "email").toLowerCase(),
    handle: str(fd, "handle").replace(/^@+/, "").toLowerCase(),
    password: amplify ? null : str(fd, "password"),
    branchId: idOf(fd, "branchId"),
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
  if (existing && (await hasGivenSeat(db, existing.id))) {
    return fail(
      amplify
        ? "A branch officer already opened an account for you. Use \"Forgot password?\" on the sign-in page to choose your password."
        : "A branch officer already opened an account for you. Sign in with the password they gave you.",
      { email: "Already registered" },
    );
  }
  if (amplify && (await authPersonByEmail(db, input.email))?.verified) {
    return fail("An account with this email already exists.", { email: "Already registered. Sign in instead." });
  }
  if (amplify && !(await mayEmailLink(db, input.email))) return fail(TOO_MANY_LINKS);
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
        passwordHash: input.password ? await hashPassword(input.password) : null,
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
  // Remembers which branch they are joining; it only opens once the email is confirmed. Someone an
  // officer removed gets no seat with a new account either: they land on the page to ask to come back.
  if (!(await removalState(branch.id, { email: input.email }))) await db.insert(roleAssignments).values({ userId, scopeType: "branch", scopeId: branch.id, branchId: branch.id, role: "volunteer" });

  if (amplify) {
    const sent = await sendPasswordLink(db, input.email, `${input.firstName} ${input.lastName}`);
    if (sent.ok) return { ok: true, data: { sentTo: input.email } };
    // Without the email the account could never be opened, so it does not stay behind.
    await db.delete(users).where(eq(users.id, userId));
    const message = authMessage(sent.code);
    return fail(message, sent.code === "INVALID_EMAIL" ? { email: message } : undefined);
  }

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
    // An account an officer opened is not this visitor's to delete.
    if (!(await hasGivenSeat(db, me.id))) await db.delete(users).where(and(eq(users.id, me.id), isNull(users.emailVerifiedAt)));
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
  const { email, password } = parsed.data;
  const db = await getDb();
  if (!(await mayTry(db, email))) return fail("Too many wrong passwords. Wait 15 minutes and try again.");
  if (amplifyAuthEnabled()) return signInWithAmplify(email, password, str(fd, "next"));

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    return fail("Email or password is incorrect.");
  }
  await clearTries(db, email);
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

async function signInWithAmplify(email: string, password: string, next: string): Promise<ActionState> {
  const db = await getDb();
  const checked = await checkAuthPassword(email, password);
  if (!checked.ok) {
    if (checked.code === "INVALID_EMAIL_OR_PASSWORD") {
      const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) return fail(authMessage(checked.code));
    } else if (checked.code !== "EMAIL_NOT_VERIFIED") {
      return fail(authMessage(checked.code));
    }
    // Right, but only a temporary password from an officer, or an address nobody has proven yet.
    if (!(await mayEmailLink(db, email))) return fail(TOO_MANY_LINKS);
    const sent = await sendPasswordLink(db, email);
    // "Too many" means one is already waiting in that inbox.
    return sent.ok || sent.code === "TOO_MANY" ? { ok: true, data: { sentTo: email } } : fail(authMessage(sent.code));
  }

  await clearTries(db, email);
  const account = await accountForAuthPerson(db, checked.data);
  await createSession(account.id);
  if (!account.emailVerifiedAt) {
    await confirmEmail(db, account);
    redirect("/welcome");
  }
  redirect(safeNext(next));
}

/** "Forgot password?" on Amplify. The answer is the same for every address, so it gives nobody away. */
export async function requestPasswordReset(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.string().email().max(120).safeParse(str(fd, "email").toLowerCase());
  if (!parsed.success) return fail("Enter a valid email.", { email: "Enter a valid email" });
  if (!amplifyAuthEnabled()) return fail("Ask a branch officer to reset your password.");
  const email = parsed.data;
  const db = await getDb();
  // Before looking the address up, so the answer still gives nobody away.
  if (!(await mayEmailLink(db, email))) return fail(TOO_MANY_LINKS);
  const [user] = await db.select({ firstName: users.firstName, lastName: users.lastName }).from(users).where(eq(users.email, email)).limit(1);
  if (user || (await authPersonByEmail(db, email))) {
    const sent = await sendPasswordLink(db, email, user ? `${user.firstName} ${user.lastName}` : "");
    // "Too many" means one is already waiting in that inbox.
    if (!sent.ok && sent.code !== "TOO_MANY") return fail(authMessage(sent.code));
  }
  return { ok: true, data: { sentTo: email } };
}

const newPasswordSchema = z.object({
  password: z.string().min(8, "Use at least 8 characters").max(100),
  token: z.string().min(1).max(500),
});

/** The password chosen through the emailed link: a first one, or a new one. Signs the person in. */
export async function choosePassword(_prev: ActionState, fd: FormData): Promise<ActionState> {
  if (!amplifyAuthEnabled()) redirect("/login");
  const parsed = newPasswordSchema.safeParse({ password: str(fd, "password"), token: str(fd, "token") });
  if (!parsed.success) return fromZod(parsed.error);
  const { password, token } = parsed.data;
  const db = await getDb();
  const email = await emailOfLink(db, str(fd, "link"));
  if (!email) return fail(authMessage("INVALID_TOKEN"));

  const done = await spendResetToken(token, password);
  if (!done.ok) return fail(authMessage(done.code), done.code.startsWith("PASSWORD") ? { password: authMessage(done.code) } : undefined);
  await db.delete(passwordLinks).where(eq(passwordLinks.email, email));

  // The password just set opens the address the link went to, so this person reads that inbox.
  const checked = await checkAuthPassword(email, password);
  const person = checked.ok ? checked.data : checked.code === "EMAIL_NOT_VERIFIED" ? await confirmAuthPerson(db, email) : null;
  if (!person) redirect("/login?reset=1");

  const account = await accountForAuthPerson(db, person);
  await db.delete(sessions).where(eq(sessions.userId, account.id));
  await clearTries(db, email);
  await createSession(account.id);
  if (!account.emailVerifiedAt) {
    await confirmEmail(db, account);
    redirect("/welcome");
  }
  redirect("/");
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
  if (!me) return fail(SIGNED_OUT);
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
  if (!me) return fail(SIGNED_OUT);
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
    await claimPastVolunteering(db, me.id);
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Verified as an IEEE member." };
}
