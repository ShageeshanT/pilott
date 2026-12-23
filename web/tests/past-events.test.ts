/** The branch's events from before Pilott: the file itself, and loading it. */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { eq } from "drizzle-orm";
import type { Db } from "../src/db/client";
import { eventChapters, events, notifications, pastVolunteers, roleAssignments, users } from "../src/db/schema";
import { CHAPTER_CATALOG } from "../src/db/seed/catalog";
import { chairsByName, fitsName, readChairNames } from "../src/lib/chair-names";
import { forgetChair } from "../src/lib/event-committee";
import { loadPastEvents, pastEventsContext, putChairs, readChairs, readPastEvents, type Chairs, type PastEvents } from "../src/lib/past-events";
import { claimPastVolunteering } from "../src/lib/past-volunteering";
import { loadPastVolunteers } from "../src/lib/past-volunteers-load";
import { parseSriLanka } from "../src/lib/time";
import { formatWhen } from "../src/lib/utils";
import { currentYear, yearStartOf } from "../src/lib/year";
import { freshDb } from "./db";
import { account, answer, branchOf, fileText, recordOf, theFile } from "./people";

let db: Db;
let close: () => Promise<void>;
let branchId: string;

before(async () => {
  ({ db, close } = await freshDb());
  branchId = (await branchOf(db)).id;
});
after(() => close());
beforeEach(async () => {
  await db.delete(users);
  await db.delete(pastVolunteers);
  await db.delete(events);
});

const load = (file: PastEvents = theFile) => db.transaction(async (tx) => loadPastEvents(await pastEventsContext(tx, branchId), file));
const all = () => db.select().from(events).orderBy(events.id);
const one = async (title: string) => (await db.select().from(events).where(eq(events.title, title)))[0];
const change = (edit: (f: PastEvents) => void) => {
  const f = structuredClone(theFile);
  edit(f);
  return f;
};

test("the file: 20 projects, and every page of the vTools list once", () => {
  const sessions = theFile.projects.flatMap((p) => p.sessions ?? []);
  assert.equal(theFile.projects.length, 20);
  assert.equal(new Set([...theFile.events.map((e) => e.id), ...sessions.map((s) => s.id)]).size, 164);
  const codes = new Set<string>(CHAPTER_CATALOG.map((c) => c.code));
  for (const e of [...theFile.projects, ...theFile.events]) {
    assert.ok(e.chapters.every((c) => codes.has(c)), e.title);
    assert.ok(!e.online || !e.venue, `${e.title} is online and has a place`);
  }
  // A session is part of the days its project ran, or the file says why not.
  for (const p of theFile.projects) {
    for (const s of p.sessions ?? []) assert.ok(p.check || (s.date! >= p.start!.slice(0, 10) && s.date! <= (p.end ?? p.start!).slice(0, 10)), `${p.title}: ${s.what}`);
  }
});

test("the file: nobody's address or phone number", () => {
  assert.doesNotMatch(fileText, /[\w.+-]+@[\w-]+\.\w/);
  assert.doesNotMatch(fileText.replace(/2026-\d\d-\d\d|"id": "\d+"|\/m\/\d+/g, ""), /(?:\+?94|\b0)[\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{4}/);
});

test("the file: a mistake is named, not loaded", () => {
  const problem = (edit: (f: PastEvents) => void) => {
    const r = readPastEvents(change(edit));
    return "problem" in r ? r.problem : "";
  };
  assert.match(problem((f) => (f.projects.find((p) => p.title === "Solace")!.start = "15.11.2026")), /^Solace: start: not a date/);
  assert.match(problem((f) => Object.assign(f.projects.find((p) => p.title === "Solace")!, { start: null, end: "2026-11-15" })), /Solace has an end but no start/);
  assert.match(problem((f) => (f.events[0].end = "2019-01-01")), /ends before it starts/);
  assert.match(problem((f) => (f.events[1].id = f.events[0].id)), /in there twice/);
});

test("everything goes in once, and a second run changes nothing", async () => {
  const first = await load();
  const rows = await all();
  assert.equal(rows.length, theFile.projects.length + theFile.events.length);
  assert.ok([...first.projects, ...first.listed].every((e) => e.state === "new"));
  assert.equal(first.maybeTwice.length, 0);
  const second = await load();
  assert.deepEqual(await all(), rows);
  assert.ok([...second.projects, ...second.listed].every((e) => e.state === "already there" && !e.filled.length));
  assert.equal(second.maybeTwice.length, 0);
});

test("sessions of a project are not events of their own", async () => {
  await load();
  const titles = (await all()).map((e) => e.title);
  assert.deepEqual(titles.filter((t) => /transitionx|cybershield 5|xtreme 5|electroverse 2\.|industry ?360|atlas|wso2/i.test(t)).sort(), ["Cybershield 5.0", "Electroverse 2.0", "Industry360", "SLIITXtreme 5.0", "TransitionX"]);
  const x = await one("TransitionX");
  assert.equal(formatWhen(x.startsAt), "21 Aug 2026, 10:00 AM");
  assert.equal(formatWhen(x.endsAt), "21 Nov 2026, 5:30 PM");
  assert.match(x.description!, /Sessions:\n- 21 Aug 2026: Physical meetup/);
  assert.equal((await db.select().from(eventChapters).where(eq(eventChapters.eventId, (await one("Electroverse 2.0")).id))).length, 2);
});

test("old events ask nobody for a report, this year's and the projects stay open", async () => {
  await load();
  const from = currentYear(7).from;
  const projects = new Set(theFile.projects.map((p) => p.title));
  for (const e of await all()) {
    if (projects.has(e.title) || e.startsAt! >= from) assert.ok(!e.closedAt && ["completed", "planning"].includes(e.status), e.title);
    else assert.ok(e.closedAt && e.status === "reported" && e.closeout.includes("vtools"), e.title);
  }
});

test("hours count in the year of the event", async () => {
  await load();
  const year = async (t: string) => yearStartOf((await one(t)).startsAt!, 7);
  assert.equal(await year("TransitionX"), 2026);
  assert.equal(await year("Lumora 2.0"), 2026);
  // Midnight in Sri Lanka is still the day before in UTC.
  assert.equal((await one("Lumora 2.0")).startsAt!.toISOString(), "2026-07-03T18:30:00.000Z");
  assert.equal(await year("Cybershield 5.0"), 2025);
});

test("renamed or moved to another day since: still the same event", async () => {
  await load();
  const robo = await one("Robofest 2023");
  await db.update(events).set({ title: "Robofest, the 2023 one", startsAt: parseSriLanka("2022-01-05"), venue: "Main hall" }).where(eq(events.id, robo.id));
  const solace = await one("Solace");
  await db.update(events).set({ title: "Project Solace" }).where(eq(events.id, solace.id));
  const before = await all();
  await db.transaction((tx) => loadPastVolunteers(tx, branchId, [answer({ name: "Nimal Perera", email: "nimal@example.lk", event: "Solace" })], theFile));
  await load();
  assert.deepEqual(await all(), before);
});

test("an event someone made by hand is used, and only its empty fields are filled", async () => {
  const chapterless = { branchId, status: "completed" as const };
  const [typed] = await db.insert(events).values({ ...chapterless, title: "cybershield  4.0!", type: "social", venue: "My own words" }).returning();
  const [closed] = await db.insert(events).values({ ...chapterless, title: "SLIITXtreme 4.0", status: "reported", closedAt: new Date() }).returning();
  const [dated] = await db.insert(events).values({ ...chapterless, title: "Robomesh 2025", startsAt: parseSriLanka("2025-10-26T09:00") }).returning();
  const r = await load();
  assert.equal((await all()).length, theFile.projects.length + theFile.events.length);
  const now = await db.select().from(events).where(eq(events.id, typed.id));
  assert.deepEqual([now[0].title, now[0].type, now[0].venue], ["cybershield  4.0!", "social", "My own words"]);
  assert.equal(formatWhen(now[0].startsAt), "23 Jun 2025, 8:00 PM");
  assert.deepEqual(r.listed.find((e) => e.title === "cybershield  4.0!")?.filled, ["date", "description"]);
  assert.deepEqual((await db.select().from(events).where(eq(events.id, closed.id)))[0], closed);
  assert.equal((await db.select().from(events).where(eq(events.id, dated.id)))[0].startsAt!.toISOString(), dated.startsAt!.toISOString());
});

test("one title in two years is two events, and a look-alike on the same day is pointed out", async () => {
  await db.insert(events).values({ branchId, title: "IEEE Day celebrations", status: "completed", startsAt: parseSriLanka("2025-10-23T14:00") });
  const r = await load();
  const cv = (await all()).filter((e) => e.title === "CV Writing Workshop");
  assert.deepEqual(cv.map((e) => e.startsAt!.getUTCFullYear()).sort(), [2019, 2020]);
  assert.deepEqual(r.maybeTwice.map((m) => [m.title, m.day]), [["IEEE Day celebrations", "2025-10-23"]]);
  assert.ok(r.maybeTwice[0].listed.includes("IEEE Day 2025"));
});

test("a date that comes later: from the file while it is empty, never over one that was typed in", async () => {
  await load(change((f) => f.projects.forEach((p) => ["Solace", "Battle Arena"].includes(p.title) && Object.assign(p, { start: null, end: null }))));
  const later = change((f) => {
    f.projects.find((p) => p.title === "Solace")!.start = "2026-09-12";
    f.projects.find((p) => p.title === "Battle Arena")!.start = "2026-09-13";
  });
  await db.update(events).set({ startsAt: parseSriLanka("2026-08-01T10:00") }).where(eq(events.title, "Battle Arena"));
  const r = await load(later);
  assert.equal(formatWhen((await one("Solace")).startsAt), "12 Sep 2026");
  assert.equal(formatWhen((await one("Battle Arena")).startsAt), "1 Aug 2026, 10:00 AM");
  assert.deepEqual(r.projects.filter((e) => e.filled.length).map((e) => e.title), ["Solace"]);
});

test("an event that is still ahead goes on the record without asking for hours", async () => {
  const form = [answer({ name: "Nimal Perera", email: "nimal@example.lk", event: "LegacIEEE" }), answer({ name: "Nimal Perera", email: "nimal@example.lk", event: "Leadspring 2.0" })];
  const ahead = change((f) => {
    f.projects.find((p) => p.title === "Leadspring 2.0")!.start = null;
    f.projects.find((p) => p.title === "LegacIEEE")!.start = "2027-01-24";
    for (const p of f.projects) if (["Leadspring 2.0", "LegacIEEE"].includes(p.title)) p.status = "upcoming";
  });
  const r = await db.transaction((tx) => loadPastVolunteers(tx, branchId, form, ahead));
  assert.deepEqual(r.events.map((e) => [e.title, e.state, e.upcoming]).sort(), [["Leadspring 2.0", "new", true], ["LegacIEEE", "new", true]]);
  assert.deepEqual([(await one("LegacIEEE")).status, formatWhen((await one("LegacIEEE")).startsAt)], ["planning", "24 Jan 2027"]);
  assert.deepEqual([(await one("Leadspring 2.0")).status, (await one("Leadspring 2.0")).startsAt], ["planning", null]);
  const u = await account(db, { email: "nimal@example.lk", name: "Nimal Perera" });
  assert.equal(await claimPastVolunteering(db, u.id), 2);
  assert.equal((await recordOf(db, u.id)).length, 2);
  const [bell] = await db.select().from(notifications).where(eq(notifications.userId, u.id));
  assert.equal(bell.title, "2 events are on your record");
  assert.match(bell.body!, /once it is over/);
});

// ---------- The chairs ----------

const chairs = (list: Chairs) => db.transaction(async (tx) => putChairs(await pastEventsContext(tx, branchId), list));
const form = (...answers: Parameters<typeof answer>[0][]) => db.transaction((tx) => loadPastVolunteers(tx, branchId, answers.map(answer), theFile));
const namesOn = async (title: string) => (await one(title)).chairNames;

test("the chairs' file: titles have to be projects", () => {
  assert.deepEqual(readChairs({ "embedx 2.0": ["Nimal"] }, theFile), { chairs: [{ title: "embedx 2.0", names: ["Nimal"] }] });
  assert.match((readChairs({ "EmbedX 9": ["Nimal"] }, theFile) as { problem: string }).problem, /not a project.*EmbedX 9/);
  for (const bad of [[], { Solace: "Nimal" }, { Solace: [] }, { Solace: [""] }]) assert.ok("problem" in readChairs(bad, theFile));
});

test("names: whole words only, and the appointed Chair is not shown twice", () => {
  assert.ok(fitsName("nimal", "Nimal Perera") && fitsName("Perera Nimal", "Nimal K. Perera"));
  assert.ok(!fitsName("Nimal", "Nimalka Perera") && !fitsName("", "Nimal Perera") && !fitsName("Nimal Silva", "Nimal Perera"));
  assert.deepEqual(readChairNames(" Nimal ,Kasun  Silva and Dilini, "), ["Nimal", "Kasun Silva", "Dilini"]);
  assert.deepEqual(readChairNames("Sandun Anderson"), ["Sandun Anderson"]);
  const lead = { firstName: "Nimal", lastName: "Perera" };
  assert.deepEqual(chairsByName(["Nimal", "Kasun"], lead), ["Kasun"]);
  assert.deepEqual(chairsByName(["Nimal", "Kasun"], null), ["Nimal", "Kasun"]);
});

test("a chair gets the full name from the form only where exactly one chairperson of that event fits", async () => {
  await form(
    { name: "Nimal Perera", event: "TransitionX", role: "Chairperson", email: "n1@example.lk" },
    { name: "Kasun Silva", event: "TransitionX", role: "Member", email: "k1@example.lk" },
    { name: "Dilini Fernando", event: "Lumora 2.0", role: "Chairperson", email: "d1@example.lk" },
    { name: "Ruwan Dias", event: "Solace", role: "Chairperson", email: "r1@example.lk" },
    { name: "Ruwan Alwis", event: "Solace", role: "Chairperson", email: "r2@example.lk" },
  );
  await load();
  const r = await chairs([
    { title: "TransitionX", names: ["Nimal", "Kasun"] },
    { title: "Solace", names: ["Ruwan"] },
    // The chairperson of another event.
    { title: "EmbedX 2.0", names: ["Dilini"] },
  ]);
  assert.deepEqual(await namesOn("TransitionX"), ["Nimal Perera", "Kasun"]);
  assert.deepEqual([await namesOn("Solace"), await namesOn("EmbedX 2.0")], [["Ruwan"], ["Dilini"]]);
  assert.deepEqual([r.names, r.set, r.fullNames, r.nobodyFits, r.severalFit], [4, 3, 1, ["TransitionX", "EmbedX 2.0"], ["Solace"]]);
});

test("a chair's name gives nobody an account, a seat or a permission", async () => {
  const u = await account(db, { email: "nimal@example.lk", name: "Nimal Perera" });
  await load();
  const seats = await db.select().from(roleAssignments);
  await chairs([{ title: "Solace", names: ["Nimal"] }]);
  assert.deepEqual(await db.select().from(roleAssignments), seats);
  assert.equal((await one("Solace")).leadUserId, null);
  assert.deepEqual(await recordOf(db, u.id), []);
  assert.equal((await db.select().from(notifications)).length, 0);
});

test("chairs again: nothing changes, a first name can become the full one, and the site's own names stay", async () => {
  await load();
  const list: Chairs = [{ title: "Solace", names: ["Nimal"] }, { title: "TransitionX", names: ["Kasun"] }, { title: "Battle Arena", names: ["Dilini"] }, { title: "Lumora 2.0", names: ["Ruwan"] }];
  const lead = await account(db, { email: "lead@example.lk", name: "Someone Else" });
  await db.update(events).set({ leadUserId: lead.id }).where(eq(events.title, "Battle Arena"));
  await db.update(events).set({ closedAt: new Date() }).where(eq(events.title, "Lumora 2.0"));
  assert.deepEqual((await chairs(list)).leftAlone, ["Battle Arena", "Lumora 2.0"]);
  const rows = await all();
  const second = await chairs(list);
  assert.deepEqual([second.set, second.same], [0, 2]);
  assert.deepEqual(await all(), rows);

  await db.update(events).set({ chairNames: ["Kasun de Silva"] }).where(eq(events.title, "TransitionX"));
  await form({ name: "Nimal Perera", event: "Solace", role: "Chairperson", email: "n1@example.lk" }, { name: "Kasun Bandara", event: "TransitionX", role: "Chairperson", email: "k1@example.lk" });
  await chairs(list);
  assert.deepEqual([await namesOn("Solace"), await namesOn("TransitionX")], [["Nimal Perera"], ["Kasun de Silva"]]);
  // Running it without the form's people does not take the full name away again.
  await load();
  assert.equal((await chairs(list)).same, 1);
});

test("an event that is not there yet is reported, not made", async () => {
  const r = await chairs([{ title: "BioForgeX", names: ["Nimal"] }]);
  assert.deepEqual([r.notHere, r.set, (await all()).length], [["BioForgeX"], 0, 0]);
});

test("deleting an account takes the full name off the events too, and nobody else's", async () => {
  await form({ name: "Nimal Perera", event: "Solace", role: "Chairperson", email: "nimal@example.lk" });
  await load();
  await chairs([{ title: "Solace", names: ["Nimal"] }, { title: "TransitionX", names: ["Kasun Silva"] }]);
  const u = await account(db, { email: "nimal@example.lk", name: "Nimal Perera" });
  const namesake = await account(db, { email: "other@example.lk", name: "Kasun Silva" });
  await claimPastVolunteering(db, u.id);
  await forgetChair(db, namesake.id);
  assert.deepEqual(await namesOn("TransitionX"), ["Kasun Silva"]);
  await forgetChair(db, u.id);
  assert.deepEqual(await namesOn("Solace"), []);
});
