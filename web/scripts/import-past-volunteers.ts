/**
 * Loads the branch's old volunteer form, and if you like IEEE's member list with it. Nothing is saved
 * unless you add --write. From web/:
 *
 *   npx tsx --env-file=.env scripts/import-past-volunteers.ts volunteers.xlsx
 *   npx tsx --env-file=.env scripts/import-past-volunteers.ts volunteers.xlsx --roster roster.csv --events --write
 *
 * The member list counts as the whole branch: whoever is not on it stays, and shows as unpaid. Add
 * --partial for a file with only some of the members, and everyone else is left as they are.
 *
 * The dates, places and chapters of the events come from scripts/past-events.json. --events also loads
 * every other event in that file, and works without the form too. An event that is in Pilott already only
 * gets what is still empty on it.
 *
 * --chairs chairs.json writes who chaired which project on it: {"Title": ["Name", "Name"]}. That file names
 * people, so it stays out of the repository. It gives nobody any permission.
 *
 * Everything happens in one transaction: all of it or nothing. A dry run does the same work and then
 * takes it back, so its counts are the real ones. Safe to run again: it only adds what is new. It
 * prints counts, never people.
 */
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { and, eq, isNull, ne, or, sql } from "drizzle-orm";
import { getDb, onAmplify, type Db } from "../src/db/client";
import { ieeeMembers, memberImports, studentBranches, users } from "../src/db/schema";
import { autoMap } from "../src/lib/csv";
import { logLine } from "../src/lib/db-error";
import { loadPastEvents, pastEventsContext, putChairs, readChairs, readPastEvents, type Chairs, type PastEventReport, type PastEvents } from "../src/lib/past-events";
import { loadPastVolunteers } from "../src/lib/past-volunteers-load";
import { importRoster } from "../src/lib/roster";
import { readRosterFile, type RosterFile } from "../src/lib/roster-file";
import { pluralize } from "../src/lib/utils";
import { readAnswers } from "../src/lib/volunteer-form";
import { readXlsx } from "../src/lib/xlsx";

class DryRun extends Error {}
class Stop extends Error {}

const line = (label: string, value: string | number) => console.log(`  ${label.padEnd(52)}${value}`);

/** Which database this is about to touch, without any password. */
function where() {
  if (onAmplify()) return `Amplify, ${process.env.AMPLIFY_BACKEND_BRANCH_ARN?.trim() || process.env.AMPLIFY_DATABASE_HOST?.trim() || process.env.AMPLIFY_BACKEND_URL?.trim()}`;
  // With only some of Amplify's values, the app would quietly fall back to the database on this computer.
  if (Object.keys(process.env).some((k) => k.startsWith("AMPLIFY_") && process.env[k]?.trim())) {
    throw new Stop("Some AMPLIFY_ values are set, but AMPLIFY_DATABASE_HOST is not. Without it this would go to the database on this computer instead of the live one. Nothing was done.");
  }
  const url = process.env.DATABASE_URL?.trim();
  if (url) return `Postgres at ${URL.canParse(url) ? new URL(url).host : "DATABASE_URL"}`;
  return `the embedded one on this computer (${process.env.PGLITE_DATA_DIR ?? ".data/pglite"})`;
}

function readBytes(file: string) {
  if (!fs.existsSync(file)) throw new Stop(`There is no file ${file}`);
  return new Uint8Array(fs.readFileSync(file));
}

function readForm(file: string) {
  const bytes = readBytes(file);
  let sheet: ReturnType<typeof readXlsx>;
  try {
    sheet = readXlsx(bytes);
  } catch {
    throw new Stop(`${path.basename(file)} can't be opened as an .xlsx file.`);
  }
  const { answers, skipped, problem } = readAnswers(sheet.headers, sheet.rows);
  if (problem) throw new Stop(problem);
  if (!answers.length) throw new Stop(`${path.basename(file)} has no answers in its first sheet.`);
  return { answers, skipped };
}

async function loadRoster(db: Db, branchId: string, file: string, roster: RosterFile, fullList: boolean) {
  const mapping = autoMap(roster.headers);
  if (!mapping.memberNumber) throw new Stop(`${path.basename(file)} has no column with the IEEE member number.`);
  const [owner] = await db.select({ id: users.id }).from(users).where(eq(users.isOwner, true)).limit(1);
  // The same row an upload leaves, so it shows in the history under Admin console → Imports.
  const [imp] = await db
    .insert(memberImports)
    .values({ uploadedById: owner?.id ?? null, branchId, fileName: path.basename(file), headers: roster.headers, columnMapping: mapping, totalRows: roster.rows.length })
    .returning({ id: memberImports.id });
  const { nowUnpaid, ...result } = await importRoster(db, roster.rows, mapping, { importId: imp.id, branchId, fullList });
  await db.update(memberImports).set({ status: "completed", completedAt: new Date(), ...result }).where(eq(memberImports.id, imp.id));
  const [{ gone }] = await db
    .select({ gone: sql<number>`count(*)::int` })
    .from(ieeeMembers)
    .where(and(eq(ieeeMembers.branchId, branchId), or(isNull(ieeeMembers.lastImportId), ne(ieeeMembers.lastImportId, imp.id))));

  console.log(`\nMember list: ${path.basename(file)}`);
  line("Rows", roster.rows.length);
  line("New members", result.inserted);
  line("Updated", result.updated);
  line("Skipped (no number, or the same number twice)", result.skipped);
  line("Accounts linked now", result.linkedAccounts);
  line("In Pilott but not in this file (they stay)", gone);
  line("Of those, paid until now and shown as unpaid", fullList ? nowUnpaid : "none, because of --partial");
  if (roster.errors.length) line("Lines that did not read cleanly", roster.errors.length);
}

function readEvents(): PastEvents {
  const read = readPastEvents(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "past-events.json"), "utf8")));
  if ("problem" in read) throw new Stop(`past-events.json: ${read.problem}`);
  return read.file;
}

const about = (e: PastEventReport) =>
  [
    e.state === "new" ? e.chapters.join(" + ") || "Student Branch" : null,
    e.date ? e.date.slice(0, 10) : "no date",
    e.state,
    e.upcoming && e.state !== "already there, not finished" ? "still ahead" : null,
    e.filled.length ? `added its ${e.filled.join(", ")}` : null,
  ]
    .filter(Boolean)
    .join(", ");

async function loadEvents(db: Db, branchId: string, file: PastEvents) {
  const r = await loadPastEvents(await pastEventsContext(db, branchId), file);
  const all = [...r.projects, ...r.listed];
  const fresh = r.listed.filter((e) => e.state === "new");
  console.log("\nOther events: past-events.json");
  line("Events in the file, besides the projects", r.listed.length);
  line("New", fresh.length);
  line("Already in Pilott", r.listed.length - fresh.length);
  line("Got something that was missing", r.listed.filter((e) => e.filled.length).length);
  line("Projects nobody filled the form in for, made now", r.projects.filter((e) => e.state === "new").map((e) => e.title).join(", ") || "none");
  const undated = all.filter((e) => !e.date);
  if (undated.length) line("Without a date", undated.map((e) => e.title).join(", "));
  for (const e of r.listed.filter((e) => e.state === "already there, not finished")) console.log(`    ${e.title}: ${e.state}`);
  const notes = new Map<string, string[]>();
  for (const e of r.listed) if (e.note) notes.set(e.note, [...(notes.get(e.note) ?? []), e.title]);
  for (const [note, titles] of notes) line(note[0].toUpperCase() + note.slice(1), pluralize(titles.length, "event"));
  if (r.maybeTwice.length) {
    console.log("\n  In Pilott on the same day as an event of the file. If two are the same event, one has to go:");
    for (const m of r.maybeTwice) console.log(`    ${m.day}  "${m.title}" in Pilott, "${m.listed.join('", "')}" in the file`);
  }
}

function readChairsFile(file: string, known: PastEvents) {
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(readBytes(file)));
  } catch (err) {
    if (err instanceof Stop) throw err;
    throw new Stop(`${path.basename(file)} is not a JSON file.`);
  }
  const read = readChairs(json, known);
  if ("problem" in read) throw new Stop(`${path.basename(file)}: ${read.problem}`);
  return read.chairs;
}

async function loadChairs(db: Db, branchId: string, file: string, chairs: Chairs) {
  const r = await putChairs(await pastEventsContext(db, branchId), chairs);
  const titles = (list: string[]) => [...new Set(list)].join(", ") || "none";
  console.log(`\nChairs: ${path.basename(file)}`);
  line("Events / names in the file", `${r.events} / ${r.names}`);
  line("Events that got their chairs now", r.set);
  line("Had the same names already", r.same);
  line("Full name found on the form", `${r.fullNames} of ${r.names}`);
  line("Name as given, nobody on the form fits", titles(r.nobodyFits));
  line("Name as given, more than one fits", titles(r.severalFit));
  line("Left alone (closed, or the site says otherwise)", titles(r.leftAlone));
  if (r.notHere.length) line("Not in Pilott, so nothing to write it on", titles(r.notHere));
}

async function loadForm(db: Db, branchId: string, file: string, form: ReturnType<typeof readForm>, known: PastEvents) {
  const r = await loadPastVolunteers(db, branchId, form.answers, known);
  console.log(`\nVolunteer form: ${path.basename(file)}`);
  line("Answers", r.answers);
  if (form.skipped) line("Rows without a name or an event, left out", form.skipped);
  line("Answered again for the same event", r.repeated);
  line("People", `${r.people.all} (${r.people.added} new, ${r.people.known} already loaded)`);
  line("Places on events", `${r.seats.added + r.seats.known} (${r.seats.added} new, ${r.seats.known} already loaded)`);
  line("Emails or numbers under two people, not used", r.sharedKeys);
  line("People only the ExCom can link by hand", r.withoutKeys);
  line("Accounts that got their events now", `${r.accounts} (${r.accountEvents} events)`);
  console.log(`\nEvents: ${r.events.length}`);
  for (const e of r.events) {
    line(e.title, `${String(e.people).padStart(3)} people, ${about(e)}`);
    if (e.note) console.log(`    ${e.note}`);
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { roster: { type: "string" }, branch: { type: "string", default: "sliit" }, events: { type: "boolean", default: false }, chairs: { type: "string" }, write: { type: "boolean", default: false }, partial: { type: "boolean", default: false } },
  });
  if (positionals.length > 1 || (!positionals.length && !values.roster && !values.events && !values.chairs)) {
    throw new Stop("Usage: npx tsx --env-file=.env scripts/import-past-volunteers.ts [volunteers.xlsx] [--roster <members.csv> [--partial]] [--events] [--chairs <chairs.json>] [--branch sliit] [--write]");
  }
  // Every file is read before the database is touched.
  const form = positionals[0] ? readForm(positionals[0]) : null;
  const known = readEvents();
  const chairs = values.chairs ? readChairsFile(values.chairs, known) : null;
  const roster = values.roster ? readRosterFile(readBytes(values.roster)) : null;
  if (roster && "problem" in roster) throw new Stop(`${path.basename(values.roster!)}: ${roster.problem}`);

  console.log(`Database: ${where()}`);
  console.log(values.write ? "Saving for real." : "Dry run: nothing will be saved.");
  const db = await getDb();
  const [branch] = await db.select().from(studentBranches).where(eq(studentBranches.slug, values.branch)).limit(1);
  if (!branch) throw new Stop(`There is no branch at /b/${values.branch}.`);
  try {
    await db.transaction(async (tx) => {
      // The member list first: it proves member numbers, and the form is matched by those too.
      if (roster) await loadRoster(tx, branch.id, values.roster!, roster, !values.partial);
      if (form) await loadForm(tx, branch.id, positionals[0], form, known);
      if (values.events) await loadEvents(tx, branch.id, known);
      // Last, when the events and the people of the form are there.
      if (chairs) await loadChairs(tx, branch.id, values.chairs!, chairs);
      if (!values.write) throw new DryRun();
    });
    console.log("\nSaved.");
  } catch (err) {
    if (!(err instanceof DryRun)) throw err;
    console.log("\nNothing was saved. Add --write to do it for real.");
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    // A database error repeats the values it was given, and those are people.
    console.error(err instanceof Stop ? err.message : `It stopped, and nothing was saved: ${logLine(err)}`);
    process.exit(1);
  });
