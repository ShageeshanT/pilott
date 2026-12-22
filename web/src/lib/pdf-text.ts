import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ieeeMembers, type EventType, type User } from "@/db/schema";
import { drawable, type Line } from "./pdf";
import { formatDay, fullName } from "./utils";

/**
 * Words on their way into a PDF. The PDF fonts only draw the letters of Western Europe, so a name or a title
 * in Sinhala or Tamil would come out blank. Here it gets a stand-in the reader can still make sense of.
 */

// Letters and signs that do not fall apart into a plain letter plus an accent, so pdf.ts would drop them.
const SPELLED: Record<string, string> = {
  œ: "oe", Œ: "OE", ł: "l", Ł: "L", đ: "d", Đ: "D", ı: "i",
  "•": "-", "‐": "-", "‑": "-", "−": "-", "ʼ": "'", "ʻ": "'", "′": "'",
};

function spell(text: string) {
  return text.replace(/[œŒłŁđĐı•‐‑−ʼʻ′]/g, (c) => SPELLED[c] ?? c);
}

/** How much of the text's letters the PDF fonts cannot draw, from 0 (none) to 1 (all of them). */
function lostShare(text: string) {
  const letters = spell(text).normalize("NFKD").match(/\p{L}/gu) ?? [];
  return letters.length ? letters.filter((c) => !/[a-z\u00c0-\u00ff]/i.test(c)).length / letters.length : 0;
}

/**
 * The text as the PDF will show it, or null when too much of it would be missing. A title that is
 * half English keeps its English half; pass a smaller `mayLose` for sentences, which stop making sense sooner.
 */
export function printable(text: string | null | undefined, mayLose = 0.5): string | null {
  if (!text || lostShare(text) > mayLose) return null;
  const clean = drawable(spell(text))
    .replace(/\(\s*\)|\[\s*\]/g, "")
    .replace(/\s+/g, " ")
    .replace(/ ([,.;:!?])/g, "$1")
    .trim();
  return /[a-z0-9\u00c0-\u00ff]/i.test(clean) ? clean : null;
}

/** A sentence someone wrote (a citation, a comment), or null when it is not in English letters. */
export function printableWords(text: string | null | undefined) {
  return printable(text, 0.1);
}

/**
 * What to tell an officer whose words cannot go on a letter or certificate, or null when all of them
 * can. Dropping a word quietly would change what the sentence says.
 */
export function needsEnglish(text: string) {
  const words = [...new Set((text.match(/\S+/g) ?? []).filter((w) => lostShare(w) > 0))];
  if (!words.length) return null;
  const which = words.length > 3 ? "this" : words.map((w) => `"${w}"`).join(", ");
  return `This is printed on a PDF, which only has English letters. Write ${which} in English.`;
}

export type PrintedName = {
  full: string;
  first: string;
  /** True when this is not the name on the account, so the page can say so before the PDF goes out. */
  changed: boolean;
};

function titled(words: string[]) {
  return words.map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

/**
 * The name to print for someone. Their own name when it is in Latin letters ("Zoë" prints as "Zoë").
 * Otherwise their name on the IEEE roster, then their @handle ("nimal-perera"), then their email.
 */
export async function printedName(user: Pick<User, "firstName" | "lastName" | "handle" | "email"> & { ieeeMemberId?: string | null }): Promise<PrintedName> {
  const own = printable(fullName(user), 0);
  if (own) return { full: own, first: printable(user.firstName, 0) ?? own, changed: false };

  if (user.ieeeMemberId) {
    const db = await getDb();
    const [member] = await db.select({ firstName: ieeeMembers.firstName, lastName: ieeeMembers.lastName }).from(ieeeMembers).where(eq(ieeeMembers.id, user.ieeeMemberId)).limit(1);
    const listed = member && (member.firstName || member.lastName) ? printable(fullName(member), 0) : null;
    if (listed) return { full: listed, first: printable(member.firstName, 0) ?? listed, changed: true };
  }
  const isWord = (w: string) => /^[a-z]{2,}$/i.test(w);
  // "member-12" is what sign-up gives an account whose name had no Latin letters.
  const handle = (user.handle ?? "").split("-").filter(isWord);
  if (handle.length && handle[0] !== "member") return { full: titled(handle), first: titled(handle.slice(0, 1)), changed: true };
  const mailbox = user.email.split("@")[0].split(/[._-]+/).filter(isWord);
  if (mailbox.length > 1) return { full: titled(mailbox), first: titled(mailbox.slice(0, 1)), changed: true };
  return { full: user.email, first: user.email, changed: true };
}

/** For the ones whose own name a PDF cannot print: what it says instead, by user id. */
export async function printedInstead(people: (Parameters<typeof printedName>[0] & { id: string })[]) {
  const others = people.filter((p) => !printable(fullName(p), 0));
  return new Map(await Promise.all(others.map(async (p) => [p.id, (await printedName(p)).full] as const)));
}

const KIND_OF_EVENT: Record<EventType, string> = {
  technical_session: "a technical session",
  workshop: "a workshop",
  industry_visit: "an industry visit",
  competition: "a competition",
  webinar: "a webinar",
  outreach: "an outreach event",
  social: "a social event",
  other: "a branch event",
};

/** An event's title for a PDF, or what kind of event it was when the title is not in English letters. */
export function printedEvent(event: { title: string; type: EventType }) {
  const title = printable(event.title);
  const kind = KIND_OF_EVENT[event.type];
  const heading = kind.replace(/^an? /, "");
  return {
    /** For a heading or a list. */
    title: title ?? heading[0].toUpperCase() + heading.slice(1),
    /** Inside a sentence: "Robotics Day" in quotes, or "a workshop". */
    inline: title ? `"${title}"` : kind,
    /** For a file name. */
    named: !!title,
  };
}

/** "Jul 2025 to Jun 2026", "Since Jul 2026" */
export function printedTerm(from: string | null, to: string | null) {
  const f = from ? formatDay(from, "MMM yyyy") : null;
  const t = to ? formatDay(to, "MMM yyyy") : null;
  if (f && t) return f === t ? f : `${f} to ${t}`;
  return f ? `Since ${f}` : t ? `Until ${t}` : null;
}

// The page buildDocument lays lines on: where the first line goes, the lowest one, and the step between them.
const TOP = 780;
const LOWEST = 76;
const STEP = 15;

/**
 * Adds lines that belong together (a heading with its first entry, the signature) and starts a new
 * page first when they would otherwise be split over two.
 */
export function addTogether(lines: Line[], block: Line[]) {
  let y = TOP;
  for (const line of lines) {
    y -= line.gapBefore ?? 0;
    if (y < LOWEST) y = TOP;
    y -= STEP;
  }
  const height = block.reduce((sum, line, i) => sum + (line.gapBefore ?? 0) + (i ? STEP : 0), 0);
  const splits = y - height < LOWEST && height < TOP - LOWEST;
  // A gap taller than the page is what makes buildDocument turn it.
  lines.push(...(splits ? [{ ...block[0], gapBefore: TOP }, ...block.slice(1)] : block));
}
