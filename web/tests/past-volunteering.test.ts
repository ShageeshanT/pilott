/**
 * Who gets whose history. Everyone is made up. Runs on a database in memory; with TEST_POSTGRES set to a
 * throwaway server it runs there too, where two sign-ins really happen at the same moment.
 */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "../src/db/client";
import { eventChapters, events, eventVolunteers, ieeeMembers, notifications, pastVolunteers, pastVolunteerSeats, roleAssignments, users } from "../src/db/schema";
import type { CurrentUser } from "../src/lib/auth";
import { claimPastVolunteering, linkPastVolunteer, waitingOnEvent } from "../src/lib/past-volunteering";
import { loadPastVolunteers } from "../src/lib/past-volunteers-load";
import { canApproveEvent, canEditTask, canManageBranch, canManageEvent } from "../src/lib/permissions";
import { linkAccounts, linkByConfirmedEmail, linkByMemberNumber } from "../src/lib/roster";
import { formatWhen } from "../src/lib/utils";
import type { FormAnswer } from "../src/lib/volunteer-form";
import { freshDb } from "./db";
import { account, answer, branchOf, onRoster, recordOf, theFile } from "./people";

let db: Db;
let real: boolean;
let close: () => Promise<void>;
let branchId: string;

before(async () => {
  ({ db, real, close } = await freshDb());
  branchId = (await branchOf(db)).id;
});
after(() => close());
beforeEach(async () => {
  await db.delete(users);
  await db.delete(pastVolunteers);
  await db.delete(events);
  await db.delete(ieeeMembers);
});

const load = (answers: FormAnswer[]) => db.transaction((tx) => loadPastVolunteers(tx, branchId, answers, theFile));
const waiting = async () => (await db.select({ name: pastVolunteers.fullName }).from(pastVolunteers).where(isNull(pastVolunteers.userId))).map((r) => r.name).sort();

test("by the address they signed up with, whatever name they use", async () => {
  await load([answer({ name: "Nimal Perera", email: "Nimal@Example.lk", event: "Solace", role: "Lead", phone: "0770000000", faculty: "Faculty of Computing" }), answer({ name: "Nimal Perera", email: "nimal@example.lk", event: "Techpulse" })]);
  const u = await account(db, { email: "nimal@example.lk", name: "NP Photography" });
  await linkByConfirmedEmail(db, u);
  assert.deepEqual(await recordOf(db, u.id), ["Solace: Finance team lead", "Techpulse: Finance team member"]);
  assert.deepEqual(await waiting(), []);
  const [now] = await db.select().from(users).where(eq(users.id, u.id));
  assert.equal(now.phone, "0770000000");
  assert.equal(now.degreeProgram, "Faculty of Computing");
  const bell = await db.select().from(notifications).where(eq(notifications.userId, u.id));
  assert.equal(bell.length, 1);
  assert.equal(bell[0].title, "2 past events are on your record");
  assert.equal(bell[0].path, "/volunteer");
});

test("by the registration number inside a SLIIT address", async () => {
  await load([answer({ name: "Kasun Silva", email: "kasun@example.lk", id: "it 99000005" })]);
  const u = await account(db, { email: "it99000005@my.sliit.lk", name: "Kasun Silva" });
  assert.equal(await claimPastVolunteering(db, u.id), 1);
});

test("by a member number the roster has under their address, and by an import that comes later", async () => {
  await load([answer({ name: "Dilini Herath", email: "old@example.lk", number: "0990000007.0" }), answer({ name: "Amaya Fernando", email: "older@example.lk", number: "990000008" })]);
  await onRoster(db, "990000007", "dilini@example.lk", "Dilini Herath");
  const u = await account(db, { email: "dilini@example.lk", name: "Dilini Herath" });
  const linked = await linkByMemberNumber(db, u, "990000007");
  assert.equal(linked.status, "linked");
  assert.equal((await recordOf(db, u.id)).length, 1);

  const later = await account(db, { email: "amaya@example.lk", name: "Amaya Fernando" });
  assert.equal(await claimPastVolunteering(db, later.id), 0);
  await onRoster(db, "990000008", "amaya@example.lk", "Amaya Fernando");
  assert.equal(await linkAccounts(db), 1);
  assert.equal((await recordOf(db, later.id)).length, 1);
});

test("a number someone only typed opens nothing", async () => {
  await load([answer({ name: "Nimal Perera", email: "nimal@example.lk", id: "IT99000001", number: "990000001" })]);
  // On nobody's roster: kept on the account, but it proves nothing.
  const thief = await account(db, { email: "thief@example.lk", name: "Nimal Perera", typedNumber: "990000001" });
  assert.equal((await linkByMemberNumber(db, thief, "990000001")).status, "not-found");
  assert.equal(await claimPastVolunteering(db, thief.id), 0);
  // On the roster under its owner's address.
  await onRoster(db, "990000001", "nimal@example.lk", "Nimal Perera");
  assert.equal((await linkByMemberNumber(db, thief, "990000001")).status, "other-email");
  await linkAccounts(db);
  assert.equal(await claimPastVolunteering(db, thief.id), 0);
  assert.deepEqual(await waiting(), ["Nimal Perera"]);
});

test("addresses that only look like the right one", async () => {
  await load([answer({ name: "Nimal Perera", email: "nimal@example.lk", id: "IT99000001" })]);
  for (const email of ["it99000001@gmail.com", "it99000001@my.sliit.lk.example.com", "it99000001@sliit.lk", "nimal@example.lk.example.com", "xnimal@example.lk", "%@example.lk", "{nimal@example.lk}"]) {
    const u = await account(db, { email, name: "Nimal Perera" });
    assert.equal(await claimPastVolunteering(db, u.id), 0, email);
  }
});

test("nothing for an address nobody confirmed, for the branch account, or for someone outside the branch", async () => {
  await load([answer({ name: "Nimal Perera", email: "nimal@example.lk" }), answer({ name: "Branch Account", email: "branch@example.lk" })]);
  const open = await account(db, { email: "nimal@example.lk", name: "Nimal Perera", confirmed: false });
  assert.equal(await claimPastVolunteering(db, open.id), 0);
  const owner = await account(db, { email: "branch@example.lk", name: "Branch Account", owner: true });
  assert.equal(await claimPastVolunteering(db, owner.id), 0);
  await db.delete(users).where(eq(users.id, open.id));
  const outside = await account(db, { email: "nimal@example.lk", name: "Nimal Perera", inBranch: false });
  await linkByConfirmedEmail(db, outside);
  assert.deepEqual(await recordOf(db, outside.id), []);
  // Once an officer lets them in, it is theirs.
  await db.insert(roleAssignments).values({ userId: outside.id, scopeType: "branch", scopeId: branchId, branchId, role: "volunteer" });
  assert.equal(await claimPastVolunteering(db, outside.id), 1);
  assert.deepEqual(await waiting(), ["Branch Account"]);
});

test("a wrong digit in the form does not give the events to whoever has that number", async () => {
  // Nimal typed ...02 for ...01, and ...02 is Kasun's.
  await load([answer({ name: "Nimal Perera", email: "nimal@example.lk", id: "IT99000002", number: "990000002" })]);
  const kasun = await account(db, { email: "it99000002@my.sliit.lk", name: "Kasun Silva" });
  assert.equal(await claimPastVolunteering(db, kasun.id), 0);
  await onRoster(db, "990000002", "it99000002@my.sliit.lk", "Kasun Silva");
  assert.equal(await linkAccounts(db), 1);
  assert.deepEqual(await recordOf(db, kasun.id), []);
  const nimal = await account(db, { email: "nimal@example.lk", name: "Nimal Perera" });
  assert.equal(await claimPastVolunteering(db, nimal.id), 1);
});

test("a form filled in for a friend stays the friend's", async () => {
  // Amaya used her own SLIIT address on Dilini's answer, and never sent one of her own.
  await load([answer({ name: "Dilini Herath", email: "it99000003@my.sliit.lk", id: "IT99000004" })]);
  const amaya = await account(db, { email: "it99000003@my.sliit.lk", name: "Amaya Silva" });
  assert.equal(await claimPastVolunteering(db, amaya.id), 0);
  const dilini = await account(db, { email: "it99000004@my.sliit.lk", name: "Dilini Herath" });
  assert.equal(await claimPastVolunteering(db, dilini.id), 1);
});

test("a number two people wrote down opens neither history, and each still gets their own", async () => {
  const r = await load([
    answer({ name: "Nimal Perera", email: "nimal@example.lk", number: "990000001", event: "Solace" }),
    answer({ name: "Kamal Perera", email: "kamal@example.lk", number: "990000001", event: "Techpulse" }),
  ]);
  assert.equal(r.people.all, 2);
  assert.equal(r.sharedKeys, 1);
  await onRoster(db, "990000001", "other@example.lk", "Nimal Perera");
  const u = await account(db, { email: "other@example.lk", name: "Nimal Perera" });
  assert.equal(await linkAccounts(db), 1);
  assert.deepEqual(await recordOf(db, u.id), []);
  const kamal = await account(db, { email: "kamal@example.lk", name: "Kamal Perera" });
  await claimPastVolunteering(db, kamal.id);
  assert.deepEqual(await recordOf(db, kamal.id), ["Techpulse: Finance team member"]);
});

test("two accounts at the same moment: one gets it, once", async () => {
  await load([answer({ name: "Nimal Perera", email: "nimal@example.lk", id: "IT99000001", event: "Solace" }), answer({ name: "Nimal Perera", email: "nimal@example.lk", id: "IT99000001", event: "Techpulse" })]);
  const a = await account(db, { email: "nimal@example.lk", name: "Nimal Perera" });
  const b = await account(db, { email: "it99000001@my.sliit.lk", name: "Nimal Perera" });
  const got = await Promise.all([a, b, a, b, a, b].map((u) => claimPastVolunteering(db, u.id)));
  assert.equal(got.reduce((x, y) => x + y), 2, got.join());
  const [mine, theirs] = [await recordOf(db, a.id), await recordOf(db, b.id)];
  assert.equal(mine.length + theirs.length, 2);
  assert.ok(!mine.length || !theirs.length);
  const [{ bells }] = await db.select({ bells: sql<number>`count(*)::int` }).from(notifications);
  assert.equal(bells, 1);
});

test("two accounts and an officer, all held at the same point: still only one gets it", async (t) => {
  if (!real) return t.skip("needs a real Postgres (TEST_POSTGRES)");
  await load([answer({ name: "Nimal Perera", email: "nimal@example.lk", id: "IT99000001", event: "Solace" })]);
  const a = await account(db, { email: "nimal@example.lk", name: "Nimal Perera" });
  const b = await account(db, { email: "it99000001@my.sliit.lk", name: "Nimal Perera" });
  const c = await account(db, { email: "someone@example.lk", name: "Someone Else" });
  const [w] = await db.select().from(pastVolunteers);
  let all: Promise<(number | null)[]> | undefined;
  await db.transaction(async (tx) => {
    // While this row is locked, every one of them has looked, seen it free, and now waits to take it.
    await tx.select().from(pastVolunteers).for("update");
    all = Promise.all([claimPastVolunteering(db, a.id), claimPastVolunteering(db, b.id), linkPastVolunteer(db, w, c.id)]);
    for (let i = 0; i < 100; i++) {
      const [{ n }] = (await tx.execute(sql`select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`)) as unknown as { n: number }[];
      if (n === 3) return;
      await new Promise((done) => setTimeout(done, 20));
    }
    throw new Error("they never met");
  });
  const got = (await all!).filter(Boolean);
  assert.deepEqual(got, [1]);
  const records = await Promise.all([a, b, c].map((u) => recordOf(db, u.id)));
  assert.equal(records.flat().length, 1);
});

test("a second run changes nothing, and a longer file adds only what is new", async () => {
  const first = [
    answer({ name: "Nimal Perera", email: "nimal@example.lk", event: "Solace" }),
    answer({ name: "Kasun Silva", email: "kasun@example.lk", number: "990000009", event: "Solace" }),
    // Shares its only number with Kasun, so it can only be recognised by name.
    answer({ name: "Ruwan Bandara", number: "990000009", event: "Solace" }),
  ];
  const one = await load(first);
  assert.deepEqual([one.people.added, one.seats.added, one.events[0].state, one.withoutKeys], [3, 3, "new", 1]);
  const nimal = await account(db, { email: "nimal@example.lk", name: "Nimal Perera", phone: "0111111111", programme: "Software Engineering" });
  await claimPastVolunteering(db, nimal.id);

  const two = await load(first);
  assert.deepEqual([two.people.added, two.seats.added, two.accountEvents, two.events[0].state], [0, 0, 0, "already there"]);

  const three = await load([...first, answer({ name: "Nimal Perera", email: "nimal@example.lk", event: "Lumora 2.0" }), answer({ name: "Kasun Silva", email: "kasun@example.lk", event: "Solace", team: "Design", role: "Lead" })]);
  assert.deepEqual([three.people.added, three.seats.added, three.accountEvents], [0, 1, 1]);
  assert.deepEqual(await recordOf(db, nimal.id), ["Lumora 2.0: Finance team member", "Solace: Finance team member"]);
  const [kasun] = await db.select({ role: pastVolunteerSeats.role }).from(pastVolunteerSeats).innerJoin(pastVolunteers, eq(pastVolunteers.id, pastVolunteerSeats.volunteerId)).where(eq(pastVolunteers.fullName, "Kasun Silva"));
  assert.equal(kasun.role, "Design team lead, Finance team member");
  // What they filled in themselves is not touched.
  const [u] = await db.select().from(users).where(eq(users.id, nimal.id));
  assert.deepEqual([u.phone, u.degreeProgram], ["0111111111", "Software Engineering"]);
});

test("the script hands events to people who already have an account", async () => {
  const u = await account(db, { email: "nimal@example.lk", name: "Nimal Perera" });
  const r = await load([answer({ name: "Nimal Perera", email: "nimal@example.lk" })]);
  assert.deepEqual([r.accounts, r.accountEvents], [1, 1]);
  assert.equal((await recordOf(db, u.id)).length, 1);
});

test("a dry run leaves nothing behind", async () => {
  await assert.rejects(
    db.transaction(async (tx) => {
      const r = await loadPastVolunteers(tx, branchId, [answer({ name: "Nimal Perera", email: "nimal@example.lk" })], theFile);
      assert.equal(r.people.added, 1);
      throw new Error("take it back");
    }),
    /take it back/,
  );
  assert.deepEqual(await waiting(), []);
  assert.equal((await db.select().from(events)).length, 0);
});

test("events: made with what the file knows, and one that is there already only gets what was empty", async () => {
  const [mine] = await db.insert(events).values({ branchId, title: "transitionx", type: "social", status: "planning", venue: "Somewhere else" }).returning();
  const r = await load(["TransitionX", "EmbedX 2.0", "IEEE Day/Tessera", "CellSpell 2.0", "Solace", "Something Else"].map((event, i) => answer({ name: `Person Number${"abcdef"[i]}`, email: `p${i}@example.lk`, event, at: `2025-0${i + 1}-02T04:00:00Z` })));
  const all = await db.select().from(events);
  assert.equal(all.length, 6);
  const by = (t: string) => all.find((e) => e.title === t)!;
  const kept = by("transitionx");
  assert.deepEqual([kept.id, kept.status, kept.type, kept.venue], [mine.id, "planning", "social", "Somewhere else"]);
  assert.equal(kept.startsAt?.toISOString(), "2026-08-21T04:30:00.000Z");
  assert.deepEqual(r.events.find((e) => e.title === "transitionx")?.filled, ["date", "description"]);
  assert.equal(r.events.find((e) => e.title === "transitionx")?.state, "already there, not finished");
  const ras = by("EmbedX 2.0");
  assert.deepEqual([ras.status, ras.type, ras.closedAt], ["completed", "workshop", null]);
  assert.equal(formatWhen(ras.startsAt), "15 Nov 2026");
  assert.equal(ras.createdAt.toISOString(), "2025-02-02T04:00:00.000Z");
  assert.ok((await db.select().from(eventChapters).where(eq(eventChapters.eventId, ras.id))).some((c) => c.chapterId === ras.chapterId));
  assert.equal(by("IEEE Day/Tessera").chapterId, null);
  assert.equal(by("Solace").startsAt, null);
  assert.match(r.events.find((e) => e.title === "CellSpell 2.0")?.note ?? "", /no EMBS chapter/);
  assert.match(r.events.find((e) => e.title === "Something Else")?.note ?? "", /not in scripts\/past-events.json/);
});

test("a lead or a chairperson from the form can't run the event", async () => {
  await load([answer({ name: "Nimal Perera", email: "nimal@example.lk", event: "EmbedX 2.0", role: "Chairperson" }), answer({ name: "Kasun Silva", email: "kasun@example.lk", event: "EmbedX 2.0", role: "Lead" })]);
  const [ev] = await db.select().from(events);
  for (const [email, name, role] of [["nimal@example.lk", "Nimal Perera", "Chairperson"], ["kasun@example.lk", "Kasun Silva", "Finance team lead"]]) {
    const u = await account(db, { email, name });
    await claimPastVolunteering(db, u.id);
    assert.deepEqual(await recordOf(db, u.id), [`EmbedX 2.0: ${role}`]);
    const roles = await db.select().from(roleAssignments).where(eq(roleAssignments.userId, u.id));
    assert.deepEqual(roles.map((r) => r.role), ["volunteer"]);
    const me = { ...u, roles } as CurrentUser;
    const scope = { ...ev, chapterIds: [ev.chapterId!] };
    assert.ok(!canManageEvent(me, scope) && !canApproveEvent(me, scope) && !canManageBranch(me, branchId));
    assert.ok(!canEditTask(me, { branchId, createdById: null, assigneeUserId: null, teamId: null, eventId: ev.id }, ev.leadUserId));
  }
});

test("the ExCom links someone by hand, once", async () => {
  await load([answer({ name: "Nimal Perera", email: "nimal@example.lk", event: "Solace" }), answer({ name: "Nimal Perera", email: "nimal@example.lk", event: "Techpulse" })]);
  const [ev] = await db.select().from(events).where(eq(events.title, "Solace"));
  const [w] = await waitingOnEvent(db, ev.id);
  assert.deepEqual([w.fullName, w.role, w.events], ["Nimal Perera", "Finance team member", 2]);
  const a = await account(db, { email: "new-address@example.lk", name: "Nimal Perera" });
  const b = await account(db, { email: "someone@example.lk", name: "Someone Else" });
  const got = await Promise.all([linkPastVolunteer(db, { id: w.id, branchId }, a.id), linkPastVolunteer(db, { id: w.id, branchId }, b.id)]);
  assert.deepEqual(got.filter((n) => n !== null), [2]);
  assert.equal((await waitingOnEvent(db, ev.id)).length, 0);
});

test("deleting the account deletes the history, and removing someone from the branch keeps it", async () => {
  await load([answer({ name: "Nimal Perera", email: "nimal@example.lk" }), answer({ name: "Kasun Silva", email: "kasun@example.lk" })]);
  const nimal = await account(db, { email: "nimal@example.lk", name: "Nimal Perera" });
  const kasun = await account(db, { email: "kasun@example.lk", name: "Kasun Silva" });
  await claimPastVolunteering(db, nimal.id);
  await claimPastVolunteering(db, kasun.id);
  await db.delete(users).where(eq(users.id, nimal.id));
  assert.deepEqual((await db.select().from(pastVolunteers)).map((p) => p.fullName), ["Kasun Silva"]);
  assert.equal((await db.select().from(pastVolunteerSeats)).length, 1);
  await db.delete(roleAssignments).where(and(eq(roleAssignments.userId, kasun.id)));
  assert.equal(await claimPastVolunteering(db, kasun.id), 0);
  assert.equal((await recordOf(db, kasun.id)).length, 1);
});

test("a seat they already have on the event stays as it is", async () => {
  const u = await account(db, { email: "nimal@example.lk", name: "Nimal Perera" });
  const [ev] = await db.insert(events).values({ branchId, title: "Solace", status: "completed" }).returning();
  await db.insert(eventVolunteers).values({ branchId, eventId: ev.id, userId: u.id, role: "Photographer", status: "registered" });
  await load([answer({ name: "Nimal Perera", email: "nimal@example.lk", event: "Solace" })]);
  assert.deepEqual(await recordOf(db, u.id), ["Solace: Photographer"]);
  assert.equal((await db.select().from(notifications)).length, 0);
});

test("something going wrong never stops a sign-in, and leaves no names in the log", async (t) => {
  const said: string[] = [];
  t.mock.method(console, "error", (m: string) => said.push(m));
  const u = await account(db, { email: "nimal@example.lk", name: "Nimal Perera" });
  await db.execute(sql`alter table past_volunteers rename to away`);
  try {
    assert.equal(await linkByConfirmedEmail(db, u), null);
  } finally {
    await db.execute(sql`alter table away rename to past_volunteers`);
  }
  assert.equal(said.length, 1);
  assert.ok(!said[0].includes("nimal"), said[0]);
});
