import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { inArray, lt, or, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { signInAttempts } from "@/db/schema";
import { amplifyAuthEnabled } from "@/lib/auth-mode";

const WINDOW_MINUTES = 15;
/** From one place. Enough for a forgotten password, far too few to guess one. */
const PER_PLACE = 10;
/** From everywhere together, so changing addresses does not help. High, so that a prankster cannot easily lock someone out. */
const PER_ACCOUNT = 100;

/** Emailed links in an hour. A whole class may join from one campus network, so a place gets many. */
const LINKS_PER_ADDRESS = 5;
const LINKS_PER_PLACE = 60;

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

/** An IPv6 connection owns a whole block of addresses and could use a new one for every try, so the block counts as one place. */
export function network(ip: string) {
  if (!ip.includes(":")) return ip;
  if (ip.includes(".")) return ip.slice(ip.lastIndexOf(":") + 1);
  const [head, tail] = ip.toLowerCase().split("::").map((half) => half.split(":").filter(Boolean));
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill("0"), ...tail] : head;
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}

/**
 * Where a request comes from. Behind Amplify the last forwarded address is Amazon's own server, which
 * many visitors share; its CDN names the visitor (address:port) and overwrites whatever they send
 * under that name. Elsewhere that header could be anyone's invention, so there the last hop counts.
 */
async function place() {
  const h = await headers();
  const viewer = amplifyAuthEnabled() ? h.get("cloudfront-viewer-address") : null;
  const ip = viewer ? viewer.trim().replace(/:\d+$/, "") : h.get("x-forwarded-for")?.split(",").pop()?.trim();
  return ip ? network(ip) : "local";
}

async function keysFor(email: string) {
  return { place: hash(`${email}|${await place()}`), account: hash(email) };
}

/** Adds one to a count that starts over after so many minutes, and says where it stands. */
async function bump(db: Db, key: string, minutes: number) {
  const fresh = sql`${signInAttempts.startedAt} > now() - make_interval(mins => ${minutes})`;
  const [row] = await db
    .insert(signInAttempts)
    .values({ key })
    .onConflictDoUpdate({
      target: signInAttempts.key,
      set: {
        count: sql`case when ${fresh} then ${signInAttempts.count} + 1 else 1 end`,
        startedAt: sql`case when ${fresh} then ${signInAttempts.startedAt} else now() end`,
      },
    })
    .returning({ count: signInAttempts.count });
  return row.count;
}

/**
 * Counts a try, then says whether it may go ahead. It has to count first: if the count came after
 * the password check, hundreds of guesses sent at the same moment would all still read "under the
 * limit". A try refused for its place is not held against the account, or one prankster could keep
 * its owner out from everywhere.
 */
export async function mayTry(db: Db, email: string): Promise<boolean> {
  const keys = await keysFor(email);
  if ((await bump(db, keys.place, WINDOW_MINUTES)) > PER_PLACE) return false;
  return (await bump(db, keys.account, WINDOW_MINUTES)) <= PER_ACCOUNT;
}

/** Whether to email this address another link. Anyone can type any address, and a day's emails are few. */
export async function mayEmailLink(db: Db, email: string): Promise<boolean> {
  if ((await bump(db, hash(`link from|${await place()}`), 60)) > LINKS_PER_PLACE) return false;
  return (await bump(db, hash(`link to|${email}`), 60)) <= LINKS_PER_ADDRESS;
}

/** The right person is in: forget their tries, and any old ones lying around. */
export async function clearTries(db: Db, email: string) {
  const keys = await keysFor(email);
  await db.delete(signInAttempts).where(or(inArray(signInAttempts.key, [keys.place, keys.account]), lt(signInAttempts.startedAt, sql`now() - interval '1 day'`)));
}
