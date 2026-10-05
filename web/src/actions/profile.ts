"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { events, tasks, userAvatars, users } from "@/db/schema";
import { destroySession, getCurrentUser } from "@/lib/auth";
import { deleteClerkUser, endClerkSession } from "@/lib/clerk-user";
import { fail, fromZod, str, succeed, type ActionState } from "@/lib/action-state";
import { cleanMemberNumber } from "@/lib/csv";
import { HANDLE_RE, handleProblem, handleTaken, normalizeHandle } from "@/lib/handle";
import { linkByMemberNumber } from "@/lib/roster";
import { hashPassword, verifyPassword } from "@/lib/password";
import { homeFor } from "@/lib/routing";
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
  graduationYear: z.string().regex(/^(19|20)\d{2}$/, "Enter a 4-digit year").optional().or(z.literal("")),
});

export async function updateProfile(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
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
      phone: p.phone || null,
      university: p.university || null,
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
  graduationYear: z.string().regex(/^(19|20)\d{2}$/, "Enter a 4-digit year").optional().or(z.literal("")),
});

/** The welcome step after sign-up: a few optional details, then into the branch. */
export async function completeOnboarding(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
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
  redirect(await homeFor(me));
}

// ---------- Profile photo ----------

const MAX_AVATAR_BYTES = 700 * 1024;

/** Checks the file really is a PNG, JPEG or WebP, whatever the browser claimed. */
function sniffImage(bytes: Uint8Array): string | null {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export async function uploadAvatar(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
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
  if (!me) return fail("Sign in first.");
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

export async function changePassword(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  const parsed = passwordSchema.safeParse({
    currentPassword: str(fd, "currentPassword"),
    newPassword: str(fd, "newPassword"),
    confirmPassword: str(fd, "confirmPassword"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  if (!me.passwordHash) return fail("This account signs in with Google, so it has no Pilott password to change.");
  if (!(await verifyPassword(parsed.data.currentPassword, me.passwordHash))) {
    return fail("Current password is incorrect.", { currentPassword: "Incorrect" });
  }
  const db = await getDb();
  await db.update(users).set({ passwordHash: await hashPassword(parsed.data.newPassword), updatedAt: new Date() }).where(eq(users.id, me.id));
  return succeed("Password changed.");
}

// ---------- Delete account ----------

/**
 * Self-service account deletion, confirmed with the current password. Roles, sessions, photo
 * and email codes go with the row (cascade); events and tasks stay but lose the person.
 */
export async function deleteAccount(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail("Sign in first.");
  if (me.isOwner) return fail("The Student Branch account cannot delete itself. It is the account the branch runs on.");
  if (me.passwordHash) {
    const password = str(fd, "password");
    if (!password) return fail("Enter your password to confirm.", { password: "Required" });
    if (!(await verifyPassword(password, me.passwordHash))) return fail("That password is not right.", { password: "Incorrect" });
  } else {
    // Accounts that sign in with Google have no Pilott password; typing the address confirms instead.
    if (str(fd, "confirmEmail").toLowerCase() !== me.email.toLowerCase()) {
      return fail("Type your email address exactly as shown to confirm.", { confirmEmail: "Does not match" });
    }
  }
  const db = await getDb();
  await db.update(events).set({ leadUserId: null }).where(eq(events.leadUserId, me.id));
  await db.update(tasks).set({ assigneeUserId: null }).where(eq(tasks.assigneeUserId, me.id));
  await db.delete(users).where(eq(users.id, me.id));
  await deleteClerkUser(me.clerkUserId);
  await endClerkSession();
  await destroySession();
  redirect("/?deleted=1");
}
