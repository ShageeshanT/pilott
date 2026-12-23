import { createHash } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { chapterCatalog, chapters, eventChapters, events, eventTypeEnum, studentBranches, type Event } from "@/db/schema";
import { DONE_EVENT_STATUSES } from "./constants";
import { dayKey, parseSriLanka } from "./time";
import { formatDay } from "./utils";
import { titleKey } from "./volunteer-form";
import { currentYear } from "./year";

/**
 * The branch's events from before Pilott, out of scripts/past-events.json. Used by
 * scripts/import-past-volunteers.ts only: it makes the ones Pilott does not have yet, and fills in what
 * is still empty on the ones it does. It never changes something that is already filled in.
 */

// ---------- The file ----------

const when = z.string().refine((v) => !!parseSriLanka(v), "not a date like 2026-11-15 or 2026-11-15T09:00").nullable();
const details = z.object({
  title: z.string().trim().min(1),
  /** Codes from the chapter catalog, the leading one first. Empty: the Student Branch itself. */
  chapters: z.array(z.string()),
  type: z.enum(eventTypeEnum.enumValues),
  start: when,
  end: when,
  venue: z.string().nullable(),
  online: z.boolean(),
  about: z.string(),
  /** What a person should look at: two sources that disagree, or something that was only worked out. */
  check: z.string().optional(),
});
const fileShape = z
  .object({
    about: z.string(),
    /** The projects on the volunteer form. One that ran over several days holds them all as its sessions. */
    projects: z.array(
      details.extend({
        status: z.enum(["done", "upcoming"]),
        sources: z.array(z.string()),
        sessions: z.array(z.object({ id: z.string(), date: when, what: z.string() })).optional(),
      }),
    ),
    /** Everything else on the branch's IEEE vTools list. `id` is its number there. */
    events: z.array(details.extend({ id: z.string().regex(/^\d+$/), start: when.refine((v) => !!v, "missing"), also: z.string().optional() })),
  })
  .superRefine((file, ctx) => {
    const ids = [...file.events.map((e) => e.id), ...file.projects.flatMap((p) => p.sessions?.map((s) => s.id) ?? [])];
    for (const id of ids.filter((v, i) => ids.indexOf(v) !== i)) ctx.addIssue(`${id} is in there twice`);
    const titles = file.projects.map((p) => titleKey(p.title));
    for (const t of titles.filter((v, i) => titles.indexOf(v) !== i)) ctx.addIssue(`${t} is in there twice`);
    for (const e of [...file.projects, ...file.events]) {
      if (e.end && !e.start) ctx.addIssue(`${e.title} has an end but no start`);
      if (e.start && e.end && parseSriLanka(e.end)! < parseSriLanka(e.start)!) ctx.addIssue(`${e.title} ends before it starts`);
    }
  });

export type PastEvents = z.infer<typeof fileShape>;
export type PastProject = PastEvents["projects"][number];
type Listed = PastEvents["events"][number];
type Details = z.infer<typeof details>;

/** Reads the file, or says in one line what is wrong with it. */
export function readPastEvents(json: unknown): { file: PastEvents } | { problem: string } {
  const read = fileShape.safeParse(json);
  if (read.success) return { file: read.data };
  const [issue] = read.error.issues;
  const [list, n] = issue.path;
  const row = (json as Record<string, { title?: string }[]> | null)?.[String(list)]?.[Number(n)];
  return { problem: [row?.title, issue.path.slice(2).join("."), issue.message].filter(Boolean).join(": ") };
}

// ---------- Making and filling in ----------

/**
 * The same event always gets the same id, so running the script again finds it, also after someone gave it
 * another title or another date.
 */
export function pastEventId(branchId: string, ref: string) {
  const h = createHash("sha256").update(`pilott-past-event:${branchId}:${ref}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Letters and numbers only, so "IEEE Day '25" and "ieee day 25" are one title. */
const looseKey = (title: string) => title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}+]/gu, "");

const DAY = 86_400_000;
const vtools = (id: string) => `https://events.vtools.ieee.org/m/${id}`;

function describe(e: Details & { id?: string; sessions?: PastProject["sessions"] }) {
  const sessions = e.sessions && e.sessions.length > 1 ? `Sessions:\n${e.sessions.map((s) => `- ${formatDay(s.date)}: ${s.what}`).join("\n")}` : "";
  return [e.about, sessions, e.id ? `On IEEE vTools: ${vtools(e.id)}` : ""].filter(Boolean).join("\n\n") || null;
}

type Here = Pick<Event, "id" | "title" | "status" | "startsAt" | "venue" | "isOnline" | "description" | "closedAt">;

/** What this script needs to know about the branch, read once. */
export async function pastEventsContext(db: Db, branchId: string) {
  const [branch] = await db.select({ startMonth: studentBranches.yearStartMonth }).from(studentBranches).where(eq(studentBranches.id, branchId)).limit(1);
  const here: Here[] = await db
    .select({ id: events.id, title: events.title, status: events.status, startsAt: events.startsAt, venue: events.venue, isOnline: events.isOnline, description: events.description, closedAt: events.closedAt })
    .from(events)
    .where(eq(events.branchId, branchId))
    .orderBy(events.createdAt);
  const chapterRows = await db
    .select({ id: chapters.id, code: chapterCatalog.code })
    .from(chapters)
    .innerJoin(chapterCatalog, eq(chapterCatalog.id, chapters.catalogId))
    .where(eq(chapters.branchId, branchId));
  return { db, branchId, here, chapterRows, year: currentYear(branch.startMonth) };
}
type Context = Awaited<ReturnType<typeof pastEventsContext>>;

export type PastEventReport = {
  title: string;
  state: "new" | "already there" | "already there, not finished";
  /** Still ahead, so nobody is asked for hours or a report yet. */
  upcoming: boolean;
  /** Chapter codes, for a new one. */
  chapters: string[];
  date: string | null;
  /** What was still empty on an event that was there already. */
  filled: string[];
  note: string | null;
};

async function make(ctx: Context, ref: string, e: Details & Parameters<typeof describe>[0], opts: { upcoming: boolean; onVtools: boolean; closed: boolean; createdAt?: Date }): Promise<{ id: string; report: PastEventReport }> {
  const found = e.chapters.flatMap((code) => ctx.chapterRows.find((c) => c.code === code) ?? []);
  const missing = e.chapters.filter((code) => !ctx.chapterRows.some((c) => c.code === code));
  const [made] = await ctx.db
    .insert(events)
    .values({
      id: pastEventId(ctx.branchId, ref),
      branchId: ctx.branchId,
      chapterId: found[0]?.id ?? null,
      title: e.title,
      type: e.type,
      status: opts.upcoming ? "planning" : opts.closed ? "reported" : "completed",
      closedAt: opts.closed ? new Date() : null,
      closeout: opts.onVtools ? ["vtools"] : [],
      description: describe(e),
      startsAt: parseSriLanka(e.start),
      endsAt: parseSriLanka(e.end),
      venue: e.venue,
      isOnline: e.online,
      ...(opts.createdAt ? { createdAt: opts.createdAt } : {}),
    })
    .returning();
  if (found.length) await ctx.db.insert(eventChapters).values(found.map((c) => ({ eventId: made.id, chapterId: c.id })));
  ctx.here.push(made);
  const note = missing.length ? `the branch has no ${missing.join(" or ")} chapter in Pilott, so it is not set` : null;
  return { id: made.id, report: { title: e.title, state: "new", upcoming: opts.upcoming, chapters: found.map((c) => c.code), date: e.start, filled: [], note } };
}

/** Only what is empty. A closed event is final, so that one stays exactly as it is. */
async function fillIn(ctx: Context, known: Here, e: Parameters<typeof describe>[0], upcoming: boolean): Promise<PastEventReport> {
  const set: Partial<typeof events.$inferInsert> = {};
  const filled: string[] = [];
  if (!known.closedAt) {
    if (!known.startsAt && e.start) {
      Object.assign(set, { startsAt: parseSriLanka(e.start), endsAt: parseSriLanka(e.end) });
      filled.push("date");
    }
    if (!known.venue && !known.isOnline && (e.venue || e.online)) {
      Object.assign(set, { venue: e.venue, isOnline: e.online });
      filled.push("place");
    }
    const description = describe(e);
    if (!known.description && description) {
      set.description = description;
      filled.push("description");
    }
  }
  if (filled.length) {
    await ctx.db.update(events).set({ ...set, updatedAt: new Date() }).where(and(eq(events.id, known.id), isNull(events.closedAt)));
    Object.assign(known, set);
  }
  const done = DONE_EVENT_STATUSES.includes(known.status);
  return {
    title: known.title,
    state: done || upcoming ? "already there" : "already there, not finished",
    upcoming: !done,
    chapters: [],
    date: known.startsAt ? dayKey(known.startsAt) : null,
    filled,
    note: null,
  };
}

/** One project of the volunteer form. Without details in the file it is still made, with only its title. */
export async function putProject(ctx: Context, title: string, file: PastEvents, firstAnswer?: Date) {
  const key = titleKey(title);
  const project = file.projects.find((p) => titleKey(p.title) === key);
  const ref = `project:${key}`;
  const known = ctx.here.find((e) => e.id === pastEventId(ctx.branchId, ref)) ?? ctx.here.find((e) => titleKey(e.title) === key);
  const e = project ?? { title, chapters: [], type: "other" as const, start: null, end: null, venue: null, online: false, about: "" };
  const upcoming = project?.status === "upcoming";
  if (known) return { id: known.id, report: await fillIn(ctx, known, e, upcoming) };
  // Never closed, whatever its year: the people on it still have to write down their hours.
  const made = await make(ctx, ref, e, { upcoming, closed: false, onVtools: !!project?.sessions?.length, createdAt: firstAnswer });
  if (!project) made.report.note = "not in scripts/past-events.json, so it counts as a Student Branch event";
  return made;
}

/** Two events with one title a year apart are two events ("CV Writing Workshop"), so the date has to fit too. */
function matches(e: Listed, here: Here) {
  if (![e.title, e.also].some((t) => t && looseKey(t) === looseKey(here.title))) return false;
  return !here.startsAt || Math.abs(here.startsAt.getTime() - parseSriLanka(e.start)!.getTime()) <= 60 * DAY;
}

/** Everything else on the vTools list, and any project nobody filled the form in for. */
export async function loadPastEvents(ctx: Context, file: PastEvents) {
  const before = ctx.here.map((e) => ({ ...e }));
  const taken = new Set<string>();
  const projects: PastEventReport[] = [];
  for (const p of file.projects) {
    const { id, report } = await putProject(ctx, p.title, file);
    taken.add(id);
    projects.push(report);
  }

  const listed: PastEventReport[] = [];
  for (const e of file.events) {
    const ref = `vtools:${e.id}`;
    const ownId = pastEventId(ctx.branchId, ref);
    const known = ctx.here.find((h) => h.id === ownId) ?? ctx.here.find((h) => !taken.has(h.id) && matches(e, h));
    if (known) {
      taken.add(known.id);
      listed.push(await fillIn(ctx, known, e, false));
      continue;
    }
    // Before this branch year there is nothing left to do on it, and closing it says so: nobody is asked for a
    // report on something from 2019. The SB ExCom can reopen one, to add people to it.
    const closed = parseSriLanka(e.start)! < ctx.year.from;
    const { id, report } = await make(ctx, ref, e, { upcoming: false, closed, onVtools: true });
    taken.add(id);
    listed.push(report);
  }

  // The same thing under another title would now be in Pilott twice. Only a person can tell.
  const days = new Map<string, string[]>();
  const put = (day: string, title: string) => days.set(day, [...(days.get(day) ?? []), title]);
  for (const e of file.events) put(e.start!.slice(0, 10), e.title);
  for (const p of file.projects) {
    for (const d of new Set([p.start, ...(p.sessions ?? []).map((s) => s.date)])) if (d) put(d.slice(0, 10), p.title);
  }
  const maybeTwice = before.flatMap((h) => {
    const same = h.startsAt && !taken.has(h.id) ? days.get(dayKey(h.startsAt)) : undefined;
    return same ? [{ title: h.title, day: dayKey(h.startsAt!), listed: same }] : [];
  });
  return { projects, listed, maybeTwice };
}
export type PastEventsReport = Awaited<ReturnType<typeof loadPastEvents>>;
