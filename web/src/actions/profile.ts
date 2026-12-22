"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { events, tasks, userAvatars, users } from "@/db/schema";
import { authMessage, checkAuthPassword, deleteLoginOf, setAuthPassword } from "@/lib/amplify-auth";
import { destroySession, endOtherSessions, getCurrentUser, type CurrentUser } from "@/lib/auth";
import { amplifyAuthEnabled } from "@/lib/auth-mode";
import { sniffImage } from "@/lib/image-type";
import { deleteClerkUser, endClerkSession } from "@/lib/clerk-user";
import { fail, fromZod, SIGNED_OUT, str, succeed, type ActionState } from "@/lib/action-state";
import { cleanMemberNumber } from "@/lib/csv";
import { HANDLE_RE, handleAvailable, handleProblem, handleTaken, normalizeHandle, releaseStaleHandle } from "@/lib/handle";
import { linkByMemberNumber } from "@/lib/roster";
import { hashPassword, verifyPassword } from "@/lib/password";
import { homeFor } from "@/lib/routing";
import { takeSharedLink } from "@/lib/shared-link";
import { SOCIALS, toSocialUrl, toWebsiteUrl } from "@/lib/socials";

/** Reads the social link fields (handles or URLs) into full URLs, with a field error for anything unusable. */
function readSocials(fd: FormData) {
  const values: Record<string, string | null> = {};
  const errors: Record<string, string> = {};
  for (const s of SOCIALS) {
    const raw = str(fd, s.field);
    const url = toSocialUrl(s.kind, raw);
    if (raw && !url) errors[s.field] = `That doesn't look like a ${s.label} handle`;
    values[s.field] = url;
  }
  const site = str(fd, "websiteUrl");
  values.websiteUrl = toWebsiteUrl(site);
  if (site && !values.websiteUrl) errors.websiteUrl = "Enter a web address like example.com";
  return { values, errors };
}

const profileSchema = z.object({
  firstName: z.string().min(1, "Required").max(60),
  lastName: z.string().min(1, "Required").max(60),
  handle: z.string().max(30).optional().or(z.literal("")),
  headline: z.string().max(120).optional().or(z.literal("")),
  bio: z.string().max(1500).optional().or(z.literal("")),
  phone: z.string().max(30).optional().or(z.literal("")),
  university: z.string().max(120).optional().or(z.literal("")),
  degreeProgram: z.string().max(120).optional().or(z.literal("")),
  graduationYear: z.string().regex(/^(19|20)\d{2}$/, "Enter a year like 2028").optional().or(z.literal("")),
});

export async function updateProfile(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const parsed = profileSchema.safeParse({
    firstName: str(fd, "firstName"),
    lastName: str(fd, "lastName"),
    handle: str(fd, "handle").replace(/^@/, ""),
    headline: str(fd, "headline"),
    bio: str(fd, "bio"),
    phone: str(fd, "phone"),
    university: str(fd, "university"),
    degreeProgram: str(fd, "degreeProgram"),
    graduationYear: str(fd, "graduationYear"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const socials = readSocials(fd);
  if (Object.keys(socials.errors).length) return fail("Please fix the highlighted fields.", socials.errors);
  const p = parsed.data;
  const db = await getDb();

  const handle = p.handle ? normalizeHandle(p.handle) : me.handle;
  if (handle) {
    if (!HANDLE_RE.test(handle)) return fail("Handles use 3–30 letters, numbers or dashes.", { handle: "Letters, numbers and dashes only" });
    if (handle !== me.handle && handleProblem(handle)) return fail("Pick another handle.", { handle: handleProblem(handle)! });
    if (await handleTaken(db, handle, me.id)) return fail("That handle is already taken.", { handle: "Taken" });
  }

  await db
    .update(users)
    .set({
      firstName: p.firstName,
      lastName: p.lastName,
      handle: handle || null,
      headline: p.headline || null,
      bio: p.bio || null,
      // Only when the form has the field. Without this, a save would wipe what it never showed.
      ...(fd.has("phone") ? { phone: p.phone || null } : {}),
      ...(fd.has("university") ? { university: p.university || null } : {}),
      degreeProgram: p.degreeProgram || null,
      graduationYear: p.graduationYear ? Number(p.graduationYear) : null,
      linkedinUrl: socials.values.linkedinUrl,
      githubUrl: socials.values.githubUrl,
      twitterUrl: socials.values.twitterUrl,
      instagramUrl: socials.values.instagramUrl,
      websiteUrl: socials.values.websiteUrl,
      updatedAt: new Date(),
    })
    .where(eq(users.id, me.id));
  revalidatePath("/", "layout");
  return succeed("Profile saved.");
}

const onboardingSchema = z.object({
  headline: z.string().max(120).optional().or(z.literal("")),
  degreeProgram: z.string().max(120).optional().or(z.literal("")),
  graduationYear: z.string().regex(/^(19|20)\d{2}$/, "Enter a year like 2028").optional().or(z.literal("")),
});

/** The welcome step after sign-up: a few optional details, then into the branch. */
export async function completeOnboarding(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const db = await getDb();
  // A member number typed on the welcome step but never checked with "Verify".
  const memberNumber = cleanMemberNumber(str(fd, "memberNumber"));
  if (memberNumber && memberNumber.length <= 20 && !me.ieeeMemberId) await linkByMemberNumber(db, me, memberNumber);
  if (fd.get("skip") !== "1") {
    const parsed = onboardingSchema.safeParse({ headline: str(fd, "headline"), degreeProgram: str(fd, "degreeProgram"), graduationYear: str(fd, "graduationYear") });
    if (!parsed.success) return fromZod(parsed.error);
    const socials = readSocials(fd);
    if (Object.keys(socials.errors).length) return fail("Please fix the highlighted fields.", socials.errors);
    const p = parsed.data;
    await db
      .update(users)
      .set({
        headline: p.headline || me.headline,
        degreeProgram: p.degreeProgram || me.degreeProgram,
        graduationYear: p.graduationYear ? Number(p.graduationYear) : me.graduationYear,
        linkedinUrl: socials.values.linkedinUrl,
        githubUrl: socials.values.githubUrl,
        twitterUrl: socials.values.twitterUrl,
        instagramUrl: socials.values.instagramUrl,
        websiteUrl: socials.values.websiteUrl,
      })
      .where(eq(users.id, me.id));
  }
  await db.update(users).set({ onboardedAt: new Date(), updatedAt: new Date() }).where(eq(users.id, me.id));
  revalidatePath("/", "layout");
  const home = await homeFor(me);
  redirect((home.startsWith("/b/") ? await takeSharedLink(home) : null) ?? home);
}

/** First Google sign-in: Google and the roster filled in the rest, so only the username is asked for. */
export async function chooseUsername(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const handle = str(fd, "handle").replace(/^@+/, "").toLowerCase();
  const problem = handleProblem(handle);
  if (problem) return fail("Pick another username.", { handle: problem });
  const db = await getDb();
  if (handle !== me.handle) {
    if (!(await handleAvailable(db, handle))) return fail("That username is already taken.", { handle: "Taken" });
    await releaseStaleHandle(db, handle);
  }
  try {
    await db.update(users).set({ handle, onboardedAt: me.onboardedAt ?? new Date(), updatedAt: new Date() }).where(eq(users.id, me.id));
  } catch (err) {
    // Someone else saved the same name in the same moment.
    const e = err as { code?: string; cause?: { code?: string } } | null;
    if (e?.code !== "23505" && e?.cause?.code !== "23505") throw err;
    return fail("That username is already taken.", { handle: "Taken" });
  }
  revalidatePath("/", "layout");
  const home = await homeFor(me);
  redirect((home.startsWith("/b/") ? await takeSharedLink(home) : null) ?? home);
}

// ---------- Profile photo ----------

const MAX_AVATAR_BYTES = 700 * 1024;

export async function uploadAvatar(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const file = fd.get("avatar");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a photo.");
  if (file.size > MAX_AVATAR_BYTES) return fail("That photo is too large. Try a smaller one.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const contentType = sniffImage(bytes);
  if (!contentType) return fail("Use a JPG, PNG or WebP image.");

  const db = await getDb();
  const now = new Date();
  const data = Buffer.from(bytes).toString("base64");
  await db
    .insert(userAvatars)
    .values({ userId: me.id, contentType, data, updatedAt: now })
    .onConflictDoUpdate({ target: userAvatars.userId, set: { contentType, data, updatedAt: now } });
  // The version suffix lets browsers cache each photo forever and still see a new one immediately.
  const url = `/api/avatar/${me.id}?v=${now.getTime().toString(36)}`;
  await db.update(users).set({ avatarUrl: url, updatedAt: now }).where(eq(users.id, me.id));
  revalidatePath("/", "layout");
  return succeed("Photo updated.", { url });
}

export async function removeAvatar(): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const db = await getDb();
  await db.delete(userAvatars).where(eq(userAvatars.userId, me.id));
  await db.update(users).set({ avatarUrl: null, updatedAt: new Date() }).where(eq(users.id, me.id));
  revalidatePath("/", "layout");
  return succeed("Photo removed.");
}

// ---------- Password ----------

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(8, "Use at least 8 characters").max(100),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" });

/** Is this the person's own password? Amplify answers when it holds the password, else the hash here does. */
async function passwordProblem(me: CurrentUser, password: string): Promise<string | null> {
  if (me.authUserId && amplifyAuthEnabled()) {
    const checked = await checkAuthPassword(me.email, password);
    if (checked.ok) return checked.data.id === me.authUserId ? null : "That password is not right.";
    return checked.code === "INVALID_EMAIL_OR_PASSWORD" ? "That password is not right." : authMessage(checked.code);
  }
  return me.passwordHash && (await verifyPassword(password, me.passwordHash)) ? null : "That password is not right.";
}

export async function changePassword(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const parsed = passwordSchema.safeParse({
    currentPassword: str(fd, "currentPassword"),
    newPassword: str(fd, "newPassword"),
    confirmPassword: str(fd, "confirmPassword"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  if (!me.passwordHash && !me.authUserId) return fail("This account signs in with Google, so it has no Pilott password to change.");
  const problem = await passwordProblem(me, parsed.data.currentPassword);
  if (problem) return fail(problem, { currentPassword: problem });
  if (me.authUserId && amplifyAuthEnabled()) {
    const changed = await setAuthPassword(me.authUserId, parsed.data.newPassword);
    if (!changed.ok) return fail(authMessage(changed.code));
  } else {
    const db = await getDb();
    await db.update(users).set({ passwordHash: await hashPassword(parsed.data.newPassword), updatedAt: new Date() }).where(eq(users.id, me.id));
  }
  await endOtherSessions(me.id);
  return succeed("Password changed. Other devices are signed out.");
}

// ---------- Delete account ----------

/**
 * Self-service account deletion, confirmed with the current password. Roles, sessions, photo
 * and email codes go with the row (cascade); events and tasks stay but lose the person.
 */
export async function deleteAccount(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  if (me.isOwner) return fail("The Student Branch account cannot delete itself. It is the account the branch runs on.");
  if (me.passwordHash || me.authUserId) {
    const password = str(fd, "password");
    if (!password) return fail("Enter your password to confirm.", { password: "Required" });
    const problem = await passwordProblem(me, password);
    if (problem) return fail(problem, { password: problem });
  } else {
    // Accounts that sign in with Google have no Pilott password; typing the address confirms instead.
    if (str(fd, "confirmEmail").toLowerCase() !== me.email.toLowerCase()) {
      return fail("Type your email address exactly as shown to confirm.", { confirmEmail: "Does not match" });
    }
  }
  // The login goes first: if it stayed, signing in again would open an empty account.
  const db = await getDb();
  if (!(await deleteLoginOf(db, me))) return fail("Your account could not be deleted just now. Try again in a minute.");
  await db.update(events).set({ leadUserId: null }).where(eq(events.leadUserId, me.id));
  await db.update(tasks).set({ assigneeUserId: null }).where(eq(tasks.assigneeUserId, me.id));
  await db.delete(users).where(eq(users.id, me.id));
  await deleteClerkUser(me.clerkUserId);
  await endClerkSession();
  await destroySession();
  redirect("/?deleted=1");
}
