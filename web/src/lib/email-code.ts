import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { emailCodes } from "@/db/schema";
import { mailTransport, sendMail, type OutgoingMail } from "./mail";

export const CODE_TTL_MINUTES = 15;
export const RESEND_COOLDOWN_SECONDS = 45;
const MAX_ATTEMPTS = 5;
const MAX_SENDS_PER_HOUR = 6;

/** EMAIL_CODES=on asks new members for a 6-digit code before anything opens; off (the default) confirms at sign-up. */
export function emailCodesEnabled() {
  return process.env.EMAIL_CODES === "on";
}

function hashCode(userId: string, code: string) {
  return createHash("sha256").update(`${userId}:${code}`).digest("hex");
}

// Local development without a mail transport: remember the last code per account so the
// verify page can show it. Never populated in production.
const g = globalThis as unknown as { __pilottDevCodes?: Map<string, string> };
const devCodes = (g.__pilottDevCodes ??= new Map<string, string>());

/** The code to show on screen in local development when no mail transport is set up. */
export function devCodeFor(userId: string) {
  if (process.env.NODE_ENV === "production" || mailTransport() !== "log") return null;
  return devCodes.get(userId) ?? null;
}

export type SendResult = { ok: true } | { ok: false; reason: "cooldown"; waitSeconds: number } | { ok: false; reason: "limit" | "failed" };

type Recipient = { id: string; email: string; firstName: string };

/**
 * Creates a fresh 6-digit code for the account's current email (replacing any older one) and
 * emails it. Rate limited: one send per cooldown window, a handful per hour.
 */
export async function issueEmailCode(db: Db, user: Recipient, { onlyIfNone = false } = {}): Promise<SendResult> {
  const now = new Date();
  const [existing] = await db.select().from(emailCodes).where(eq(emailCodes.userId, user.id)).limit(1);
  if (onlyIfNone && existing && existing.email === user.email && existing.expiresAt > now && existing.attempts < MAX_ATTEMPTS) return { ok: true };

  let sendsThisHour = 1;
  let hourStartedAt = now;
  if (existing) {
    const since = (now.getTime() - existing.sentAt.getTime()) / 1000;
    if (since < RESEND_COOLDOWN_SECONDS) return { ok: false, reason: "cooldown", waitSeconds: Math.ceil(RESEND_COOLDOWN_SECONDS - since) };
    if (now.getTime() - existing.hourStartedAt.getTime() < 3_600_000) {
      if (existing.sendsThisHour >= MAX_SENDS_PER_HOUR) return { ok: false, reason: "limit" };
      sendsThisHour = existing.sendsThisHour + 1;
      hourStartedAt = existing.hourStartedAt;
    }
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const values = {
    email: user.email,
    codeHash: hashCode(user.id, code),
    expiresAt: new Date(now.getTime() + CODE_TTL_MINUTES * 60_000),
    attempts: 0,
    sentAt: now,
    sendsThisHour,
    hourStartedAt,
  };
  await db
    .insert(emailCodes)
    .values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: emailCodes.userId, set: values });

  try {
    await sendMail(codeEmail(user, code));
  } catch (err) {
    console.error("[mail] could not send the confirmation code:", err);
    // Let them retry straight away; the hourly count still applies.
    await db.update(emailCodes).set({ sentAt: new Date(0) }).where(eq(emailCodes.userId, user.id));
    return { ok: false, reason: "failed" };
  }
  if (mailTransport() === "log") {
    console.info(`[pilott] confirmation code for ${user.email}: ${code}`);
    if (process.env.NODE_ENV !== "production") devCodes.set(user.id, code);
  }
  return { ok: true };
}

export type CheckResult = { ok: true } | { ok: false; reason: "missing" | "expired" | "locked" } | { ok: false; reason: "wrong"; left: number };

/** Checks a typed code. Each guess is counted before comparing, so parallel guesses can't beat the limit. */
export async function checkEmailCode(db: Db, user: { id: string; email: string }, code: string): Promise<CheckResult> {
  const [row] = await db
    .update(emailCodes)
    .set({ attempts: sql`${emailCodes.attempts} + 1` })
    .where(and(eq(emailCodes.userId, user.id), lt(emailCodes.attempts, MAX_ATTEMPTS)))
    .returning();
  if (!row) {
    const [any] = await db.select({ userId: emailCodes.userId }).from(emailCodes).where(eq(emailCodes.userId, user.id)).limit(1);
    return { ok: false, reason: any ? "locked" : "missing" };
  }
  if (row.email !== user.email) return { ok: false, reason: "missing" };
  if (row.expiresAt < new Date()) return { ok: false, reason: "expired" };

  const a = Buffer.from(hashCode(user.id, code));
  const b = Buffer.from(row.codeHash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    const left = MAX_ATTEMPTS - row.attempts;
    return left > 0 ? { ok: false, reason: "wrong", left } : { ok: false, reason: "locked" };
  }
  await db.delete(emailCodes).where(eq(emailCodes.userId, user.id));
  devCodes.delete(user.id);
  return { ok: true };
}

/** What the verify page needs to know about the account's current code. */
export async function codeStatus(db: Db, user: { id: string; email: string }) {
  const [row] = await db
    .select({ email: emailCodes.email, sentAt: emailCodes.sentAt, expiresAt: emailCodes.expiresAt, attempts: emailCodes.attempts })
    .from(emailCodes)
    .where(eq(emailCodes.userId, user.id))
    .limit(1);
  const now = Date.now();
  const locked = !!row && row.attempts >= MAX_ATTEMPTS;
  return {
    now,
    /** No usable code: never sent, sent to another address, expired, or too many wrong tries. */
    dead: !row || row.email !== user.email || row.expiresAt.getTime() < now || locked,
    locked,
    /** When "Send a new code" unlocks (epoch ms). */
    resendAt: row ? row.sentAt.getTime() + RESEND_COOLDOWN_SECONDS * 1000 : 0,
  };
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function codeEmail(user: Recipient, code: string): OutgoingMail {
  const name = escapeHtml(user.firstName);
  return {
    to: user.email,
    subject: `${code} is your Pilott code`,
    text: `Hi ${user.firstName},\n\nYour Pilott confirmation code is ${code}. It expires in ${CODE_TTL_MINUTES} minutes.\n\nIf you didn't sign up for Pilott, you can ignore this email.\n\n— Pilott, IEEE Student Branch of SLIIT`,
    html: `<!doctype html><html><body style="margin:0;background:#f5f7fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0b0d12">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border:1px solid #e7e9f0;border-radius:14px;padding:28px">
<tr><td style="font-size:20px;font-weight:800;letter-spacing:-0.02em">Pilott</td></tr>
<tr><td style="padding-top:18px;font-size:14px;line-height:1.55;color:#4b5163">Hi ${name}, here is your code to confirm this email address:</td></tr>
<tr><td style="padding:18px 0"><div style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:10px;color:#0d43d9;background:#e6eeff;border-radius:10px;padding:14px 0;text-align:center">${code}</div></td></tr>
<tr><td style="font-size:12.5px;line-height:1.55;color:#7b8194">It expires in ${CODE_TTL_MINUTES} minutes. If you didn't sign up for Pilott, you can ignore this email.</td></tr>
</table>
<div style="padding-top:14px;font-size:11px;color:#7b8194">Pilott · IEEE Student Branch of SLIIT</div>
</td></tr></table></body></html>`,
  };
}
