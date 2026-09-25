"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, fromZod, str, succeed, type ActionState } from "@/lib/action-state";
import { HANDLE_RE, handleTaken, normalizeHandle } from "@/lib/handle";
import { hashPassword, verifyPassword } from "@/lib/password";

const url = z.string().url("Enter a full URL, starting with https://").max(200).optional().or(z.literal(""));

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
  linkedinUrl: url,
  githubUrl: url,
  websiteUrl: url,
  twitterUrl: url,
  instagramUrl: url,
  avatarUrl: url,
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
    linkedinUrl: str(fd, "linkedinUrl"),
    githubUrl: str(fd, "githubUrl"),
    websiteUrl: str(fd, "websiteUrl"),
    twitterUrl: str(fd, "twitterUrl"),
    instagramUrl: str(fd, "instagramUrl"),
    avatarUrl: str(fd, "avatarUrl"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const p = parsed.data;
  const db = await getDb();

  const handle = p.handle ? normalizeHandle(p.handle) : me.handle;
  if (handle) {
    if (!HANDLE_RE.test(handle)) return fail("Handles use 3–30 letters, numbers or dashes.", { handle: "Letters, numbers and dashes only" });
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
      linkedinUrl: p.linkedinUrl || null,
      githubUrl: p.githubUrl || null,
      websiteUrl: p.websiteUrl || null,
      twitterUrl: p.twitterUrl || null,
      instagramUrl: p.instagramUrl || null,
      avatarUrl: p.avatarUrl || null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, me.id));
  revalidatePath("/", "layout");
  return succeed("Profile saved.");
}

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
  if (!(await verifyPassword(parsed.data.currentPassword, me.passwordHash))) {
    return fail("Current password is incorrect.", { currentPassword: "Incorrect" });
  }
  const db = await getDb();
  await db.update(users).set({ passwordHash: await hashPassword(parsed.data.newPassword), updatedAt: new Date() }).where(eq(users.id, me.id));
  return succeed("Password changed.");
}
