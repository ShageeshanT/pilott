import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import type { OutsideIdentity } from "@/lib/outside-user";
import { siteOrigin } from "@/lib/site-origin";

/**
 * "Continue with Google" without a service in between: the browser goes to Google, comes back to
 * /api/google/callback with a one-time code, and this server trades the code for the person's name,
 * email and photo. Nothing of Google's is kept, only the id of the account. Pilott asks for basic
 * details only, so Google sets no limit on how many people can use it.
 */

/** Local tests stand in for Google with a server on this computer; no other address is accepted. */
function standIn() {
  const url = process.env.GOOGLE_TEST_SERVER?.trim().replace(/\/+$/, "");
  return url && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url) ? url : null;
}
const authorizeUrl = () => (standIn() ? `${standIn()}/authorize` : "https://accounts.google.com/o/oauth2/v2/auth");
const tokenUrl = () => (standIn() ? `${standIn()}/token` : "https://oauth2.googleapis.com/token");

const COOKIE = "pilott_google";
const COOKIE_PATH = "/api/google";
const MINUTES = 10;
const TIMEOUT_MS = 10_000;

const flowSchema = z.object({ state: z.string(), verifier: z.string(), nonce: z.string(), next: z.string(), from: z.enum(["login", "signup"]) });
type Flow = z.infer<typeof flowSchema>;
export type GooglePage = Flow["from"];

const claimsSchema = z.object({
  iss: z.string(),
  aud: z.string(),
  exp: z.number(),
  nonce: z.string(),
  sub: z.string().min(1).max(255),
  email: z.email(),
  email_verified: z.union([z.boolean(), z.enum(["true", "false"])]).transform((v) => v === true || v === "true"),
  name: z.string().optional(),
  given_name: z.string().optional(),
  family_name: z.string().optional(),
  picture: z.string().optional(),
});

/** Why a Google sign-in did not finish; the page shows a sentence for each (see google-problem.tsx). */
export type GoogleProblemCode = "cancelled" | "expired" | "unverified" | "taken" | "failed";

const secret = () => randomBytes(32).toString("base64url");
const redirectUri = async () => `${await siteOrigin()}/api/google/callback`;

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Remembers this attempt in the browser that started it, and answers where to send that browser. */
export async function startGoogle(next: string, from: GooglePage): Promise<string> {
  const flow: Flow = { state: secret(), verifier: secret(), nonce: secret(), next, from };
  (await cookies()).set(COOKIE, JSON.stringify(flow), {
    httpOnly: true,
    // Lax: the cookie has to come along when Google sends the browser back.
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: COOKIE_PATH,
    maxAge: MINUTES * 60,
  });
  const url = new URL(authorizeUrl());
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
    redirect_uri: await redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"),
    code_challenge_method: "S256",
    // Many people have a private and a university account: always let them pick.
    prompt: "select_account",
  }).toString();
  return url.toString();
}

/** The attempt this browser started, forgotten as soon as it is read: each one counts once. */
async function takeFlow(): Promise<Flow | null> {
  const store = await cookies();
  const raw = store.get(COOKIE)?.value;
  if (!raw) return null;
  store.set(COOKIE, "", { path: COOKIE_PATH, maxAge: 0 });
  try {
    return flowSchema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

type Finished = { ok: true; identity: OutsideIdentity; next: string } | { ok: false; problem: GoogleProblemCode; from: GooglePage; next: string };

/** Google sent the browser back: checks that this browser asked, and learns who it is. */
export async function finishGoogle(params: URLSearchParams): Promise<Finished> {
  const flow = await takeFlow();
  const no = (problem: GoogleProblemCode): Finished => ({ ok: false, problem, from: flow?.from ?? "login", next: flow?.next ?? "" });
  if (!flow || !same(params.get("state") ?? "", flow.state)) return no("expired");
  if (params.get("error")) return no(params.get("error") === "access_denied" ? "cancelled" : "failed");
  const code = params.get("code");
  if (!code) return no("failed");

  let claims: z.infer<typeof claimsSchema>;
  try {
    const res = await fetch(tokenUrl(), {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
        redirect_uri: await redirectUri(),
        grant_type: "authorization_code",
        code_verifier: flow.verifier,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const json = (await res.json().catch(() => null)) as { id_token?: string; error?: string } | null;
    if (!res.ok || !json?.id_token) {
      // Google names the reason (invalid_client, redirect_uri_mismatch…); it holds nothing personal.
      console.error(`[google] the code was refused: ${res.status} ${json?.error ?? ""}`);
      return no(json?.error === "invalid_grant" ? "expired" : "failed");
    }
    // The token came straight from Google over TLS, so who wrote it is certain and its signature
    // adds nothing (OpenID Connect Core 3.1.3.7). What it says still has to be about this attempt.
    claims = claimsSchema.parse(JSON.parse(Buffer.from(json.id_token.split(".")[1] ?? "", "base64url").toString("utf8")));
  } catch (err) {
    console.error("[google] no usable answer:", err instanceof z.ZodError ? err.issues.map((i) => i.path.join(".")).join(", ") : err);
    return no("failed");
  }
  const issuers = standIn() ? [standIn()] : ["https://accounts.google.com", "accounts.google.com"];
  if (!issuers.includes(claims.iss) || claims.aud !== process.env.GOOGLE_CLIENT_ID!.trim() || claims.exp * 1000 < Date.now() || !same(claims.nonce, flow.nonce)) {
    console.error("[google] the answer was not meant for this sign-in");
    return no("failed");
  }
  if (!claims.email_verified) return no("unverified");

  const [first, ...rest] = (claims.name ?? "").trim().split(/\s+/);
  const clip = (v: string | undefined) => v?.trim().slice(0, 60) || null;
  return {
    ok: true,
    next: flow.next,
    identity: {
      id: claims.sub,
      email: claims.email,
      firstName: clip(claims.given_name) ?? clip(first),
      lastName: claims.given_name ? clip(claims.family_name) : clip(claims.family_name) ?? clip(rest.join(" ")),
      imageUrl: claims.picture?.startsWith("https://") ? claims.picture : null,
    },
  };
}
