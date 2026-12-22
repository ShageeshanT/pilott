import "server-only";
import { headers } from "next/headers";
import { and, eq, gt, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { passwordLinks, sessions, users, type User } from "@/db/schema";
import { amplifyAuthEnabled } from "@/lib/auth-mode";
import { nextFreeHandle } from "@/lib/handle";
import { attachOnlyBranch } from "@/lib/outside-user";
import { linkByConfirmedEmail } from "@/lib/roster";
import { siteOrigin } from "@/lib/site-origin";

/**
 * Amplify's login service (a managed Better Auth server) keeps the passwords and emails the links.
 * Pilott asks it "is this password right?" from the server, then opens its own session, so a page
 * never waits on a second service to know who is looking at it.
 *
 * There is one way in for everybody: a link sent to the address, where the person chooses their
 * password. Joining, replacing an officer's temporary password and "Forgot password?" all use it.
 * Nobody can hold a password for an address they cannot read, and a mail scanner that opens links
 * by itself changes nothing.
 */

export type AuthPerson = { id: string; email: string; name: string; verified: boolean };
type Answer<T> = { ok: true; data: T } | { ok: false; code: string };

const TIMEOUT_MS = 15_000;

function authUrl(path = "") {
  return `${process.env.AMPLIFY_BACKEND_URL!.trim().replace(/\/+$/, "")}/auth${path}`;
}

async function post<T>(path: string, body: Record<string, unknown>): Promise<Answer<T>> {
  try {
    const res = await fetch(authUrl(path), {
      method: "POST",
      headers: { "content-type": "application/json", apikey: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!.trim() },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const json = (await res.json().catch(() => null)) as (T & { code?: string }) | null;
    if (res.ok) return { ok: true, data: json as T };
    if (res.status === 429) return { ok: false, code: "TOO_MANY" };
    if (!json?.code) console.error(`[amplify] ${path} answered ${res.status}`);
    return { ok: false, code: json?.code ?? "UNREACHABLE" };
  } catch (err) {
    console.error(`[amplify] ${path} did not answer:`, err);
    return { ok: false, code: "UNREACHABLE" };
  }
}

/**
 * Asks again when the login service stumbles (a dropped connection, a 502), instead of leaving a
 * person halfway through an account. Only for questions that may safely be asked twice, and not
 * after a long silence: then the service is down and waiting longer helps nobody.
 */
async function insist<T>(ask: () => Promise<T>, stumbled: (answer: T) => boolean): Promise<T> {
  const start = Date.now();
  let answer = await ask();
  for (const wait of [250, 1000]) {
    if (!stumbled(answer) || Date.now() - start > 4000) break;
    await new Promise((done) => setTimeout(done, wait));
    answer = await ask();
  }
  return answer;
}

/** For the admin calls: no status at all means that no answer came. */
const noAnswer = ({ error }: { error: { status?: number } | null }) => !!error && !(error.status && error.status < 500);

async function admin() {
  const { createServerAdmin } = await import("@aws-amplifygen3/auth-js/server");
  return createServerAdmin({ baseUrl: authUrl() });
}

/** Where an emailed link comes back to. Amplify refuses any address that is not this site's own. */
async function backTo(path: string) {
  return new URL(path, (await headers()).get("origin") ?? (await siteOrigin())).toString();
}

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Email or password is incorrect.",
  TOO_MANY: "Too many tries. Wait a minute and try again.",
  BANNED_USER: "This account is blocked. Ask a branch officer about it.",
  PASSWORD_TOO_SHORT: "Use at least 8 characters.",
  PASSWORD_TOO_LONG: "That password is too long. Use up to 100 characters.",
  INVALID_EMAIL: "That email address doesn't look right.",
  INVALID_TOKEN: "That link has expired or was already used. Ask for a new one.",
};

/** What to tell the person for a code from the login service. */
export function authMessage(code: string) {
  return messages[code] ?? "Sign-in isn't answering just now. Try again in a minute.";
}

/** Checks a password. A right password on an unconfirmed address answers EMAIL_NOT_VERIFIED. */
export async function checkAuthPassword(email: string, password: string): Promise<Answer<AuthPerson>> {
  const res = await insist(
    () => post<{ user?: { id?: string; email?: string; name?: string; emailVerified?: boolean } }>("/sign-in/email", { email, password }),
    (answer) => !answer.ok && answer.code === "UNREACHABLE",
  );
  if (!res.ok) return res;
  const u = res.data?.user;
  if (!u?.id || !u.email) return { ok: false, code: "UNREACHABLE" };
  if (u.emailVerified !== true) return { ok: false, code: "EMAIL_NOT_VERIFIED" };
  return { ok: true, data: { id: u.id, email: u.email.toLowerCase(), name: u.name ?? "", verified: true } };
}

/** How long an emailed link works. Same as resetPasswordTokenExpiresIn in amplify.jsonc. */
export const LINK_HOURS = 3;

/** Emails a link for choosing a password, and first makes the login when the address has none. */
export async function sendPasswordLink(db: Db, email: string, name = ""): Promise<Answer<unknown>> {
  if (!(await authPersonByEmail(db, email))) {
    const service = await admin();
    const { error } = await insist(() => service.createUser({ email, name: name.trim() || email.split("@")[0], data: { emailVerified: false } }), noAnswer);
    // An answer that got lost may have made the login all the same.
    if (error && !(await authPersonByEmail(db, email))) {
      console.error("[amplify] could not make the login:", error);
      return { ok: false, code: "UNREACHABLE" };
    }
  }
  const [link] = await db.insert(passwordLinks).values({ email }).returning({ id: passwordLinks.id });
  return post("/request-password-reset", { email, redirectTo: await backTo(`/reset-password/${link.id}`) });
}

/** The address a link was sent to, or null when it is made up, used or too old. */
export async function emailOfLink(db: Db, id: string): Promise<string | null> {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null;
  const [row] = await db
    .select({ email: passwordLinks.email })
    .from(passwordLinks)
    .where(and(eq(passwordLinks.id, id), gt(passwordLinks.createdAt, new Date(Date.now() - LINK_HOURS * 3_600_000))))
    .limit(1);
  return row?.email ?? null;
}

export async function spendResetToken(token: string, newPassword: string) {
  return post("/reset-password", { token, newPassword });
}

/** Reads the login service's own user table; the app's database role may see these columns only. */
export async function authPersonByEmail(db: Db, email: string): Promise<AuthPerson | null> {
  const rows = (await db.execute(
    sql`select id, name, email, "emailVerified" as verified from auth."user" where lower(email) = ${email.toLowerCase()} limit 1`,
  )) as unknown as AuthPerson[];
  const row = rows[0];
  return row ? { id: row.id, email: row.email.toLowerCase(), name: row.name ?? "", verified: row.verified === true } : null;
}

/** Marks the address as proven, after its owner chose a password through the emailed link. */
export async function confirmAuthPerson(db: Db, email: string): Promise<AuthPerson | null> {
  const person = await authPersonByEmail(db, email);
  if (!person || person.verified) return person;
  const service = await admin();
  const { error } = await insist(() => service.updateUser({ userId: person.id, data: { emailVerified: true } }), noAnswer);
  if (!error) return { ...person, verified: true };
  console.error("[amplify] could not confirm the address:", error);
  return null;
}

/** Removes this person's login, also one they never used. False when it may still be there. */
export async function deleteLoginOf(db: Db, user: Pick<User, "email" | "authUserId">): Promise<boolean> {
  if (!amplifyAuthEnabled()) return true;
  const userId = user.authUserId ?? (await authPersonByEmail(db, user.email))?.id;
  if (!userId) return true;
  const service = await admin();
  const { error } = await insist(() => service.deleteUser({ userId }), noAnswer);
  // Already gone is what we wanted.
  if (error && error.status !== 404) {
    console.error("[amplify] could not delete the login:", error);
    return false;
  }
  return true;
}

export async function setAuthPassword(authUserId: string, newPassword: string): Promise<Answer<null>> {
  const service = await admin();
  const { error } = await insist(() => service.setUserPassword({ userId: authUserId, newPassword }), noAnswer);
  if (!error) return { ok: true, data: null };
  console.error("[amplify] could not set the password:", error);
  return { ok: false, code: String(error.code ?? "UNREACHABLE") };
}

/**
 * The Pilott account behind a confirmed login: by its id, else by its address, else a new one (a
 * login made in the AWS console, or a sign-up that stopped halfway).
 */
export async function accountForAuthPerson(db: Db, person: AuthPerson): Promise<User> {
  const [byId] = await db.select().from(users).where(eq(users.authUserId, person.id)).limit(1);
  if (byId) return byId;

  const [byEmail] = await db.select().from(users).where(eq(users.email, person.email)).limit(1);
  if (byEmail) {
    const [linked] = await db
      .update(users)
      .set({ authUserId: person.id, passwordHash: null, updatedAt: new Date() })
      .where(eq(users.id, byEmail.id))
      .returning();
    // Whoever was signed in here before had not proven the address; this person just did.
    if (byEmail.authUserId !== person.id) await db.delete(sessions).where(eq(sessions.userId, byEmail.id));
    return linked;
  }

  const [firstName, ...rest] = person.name.trim().split(/\s+/);
  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(users)
      .values({
        email: person.email,
        authUserId: person.id,
        firstName: (firstName || "Member").slice(0, 60),
        lastName: rest.join(" ").slice(0, 60),
        handle: await nextFreeHandle(tx, person.email.split("@")[0] || "member"),
        emailVerifiedAt: new Date(),
      })
      .returning();
    await attachOnlyBranch(tx, row);
    return row;
  });
  await linkByConfirmedEmail(db, created);
  return created;
}
