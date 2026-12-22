/**
 * Loads the branch's old volunteer form, and if you like IEEE's member list with it. Nothing is saved
 * unless you add --write. From web/:
 *
 *   npx tsx --env-file=.env scripts/import-past-volunteers.ts volunteers.xlsx
 *   npx tsx --env-file=.env scripts/import-past-volunteers.ts volunteers.xlsx --roster roster.csv --write
 *
 * The member list counts as the whole branch: whoever is not on it stays, and shows as unpaid. Add
 * --partial for a file with only some of the members, and everyone else is left as they are.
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
import { loadPastVolunteers } from "../src/lib/past-volunteers-load";
import { importRoster } from "../src/lib/roster";
import { readRosterFile, type RosterFile } from "../src/lib/roster-file";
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

async function loadForm(db: Db, branchId: string, file: string, form: ReturnType<typeof readForm>) {
  const r = await loadPastVolunteers(db, branchId, form.answers);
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
    line(e.title, `${String(e.people).padStart(3)} people, ${e.chapter ?? (e.state === "new" ? "Student Branch" : "chapters unchanged")}, ${e.state}`);
    if (e.note) console.log(`    ${e.note}`);
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { roster: { type: "string" }, branch: { type: "string", default: "sliit" }, write: { type: "boolean", default: false }, partial: { type: "boolean", default: false } },
  });
  if (positionals.length > 1 || (!positionals.length && !values.roster)) {
    throw new Stop("Usage: npx tsx --env-file=.env scripts/import-past-volunteers.ts <volunteers.xlsx> [--roster <members.csv> [--partial]] [--branch sliit] [--write]");
  }
  // Both files are read before the database is touched.
  const form = positionals[0] ? readForm(positionals[0]) : null;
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
      if (form) await loadForm(tx, branch.id, positionals[0], form);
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
