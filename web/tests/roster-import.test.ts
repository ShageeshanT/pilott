/** Loading a member list: who counts as paid afterwards. Everyone is made up. */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { eq } from "drizzle-orm";
import type { Db } from "../src/db/client";
import { ieeeMembers, memberImports, studentBranches, users } from "../src/db/schema";
import { autoMap } from "../src/lib/csv";
import { countLeftOut, importRoster } from "../src/lib/roster";
import { freshDb } from "./db";
import { account, branchOf } from "./people";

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
  await db.delete(ieeeMembers);
});

const row = (n: number, status = "Active") => ({ "Member Number": `99000000${n}`, Email: `m${n}@example.lk`, "First Name": `Member${n}`, "IEEE Status": status, "Renew Year": "2026" });
const load = async (rows: Record<string, string>[], fullList: boolean, to: string | null = branchId) => {
  const [imp] = await db.insert(memberImports).values({ fileName: "list.csv" }).returning();
  return importRoster(db, rows, autoMap(["Member Number", "Email", "First Name", "IEEE Status", "Renew Year"]), { importId: imp.id, branchId: to, fullList });
};
const statuses = async () => Object.fromEntries((await db.select().from(ieeeMembers)).map((m) => [Number(m.memberNumber.slice(-1)), m.status]));

test("whoever is not on the full list stays, and shows as unpaid until a list has them again", async () => {
  const u = await account(db, { email: "m2@example.lk", name: "Member Two" });
  await load([row(1), row(2), row(3, "Arrears"), row(4, "Inactive")], true);
  assert.deepEqual(await statuses(), { 1: "active", 2: "active", 3: "arrears", 4: "inactive" });
  const paid = async () => (await db.select().from(users).where(eq(users.id, u.id)))[0];
  assert.equal((await paid()).memberStatus, "active");

  const r = await load([row(1), row(5)], true);
  assert.deepEqual([r.inserted, r.updated, r.nowUnpaid], [1, 1, 1]);
  assert.deepEqual(await statuses(), { 1: "active", 2: "arrears", 3: "arrears", 4: "inactive", 5: "active" });
  // Their account stays linked and verified. Only the dues say something else.
  const now = await paid();
  assert.equal(now.memberStatus, "arrears");
  assert.ok(now.ieeeMemberId && now.verifiedAt);
  // What IEEE last said about them is not rewritten.
  const [m] = await db.select().from(ieeeMembers).where(eq(ieeeMembers.memberNumber, "990000002"));
  assert.deepEqual([m.statusRaw, m.paidThrough, m.branchId], ["Active", "2026", branchId]);

  await load([row(1), row(2), row(5)], true);
  assert.equal((await statuses())[2], "active");
  assert.equal((await paid()).memberStatus, "active");
});

test("a part of the list, a list with no readable numbers, and a list for no branch change nobody else", async () => {
  await load([row(1), row(2)], true);
  assert.equal((await load([row(3)], false)).nowUnpaid, 0);
  assert.equal((await load([{ ...row(4), "Member Number": "" }], true)).nowUnpaid, 0);
  assert.equal((await load([row(3)], true, null)).nowUnpaid, 0);
  assert.deepEqual(await statuses(), { 1: "active", 2: "active", 3: "active" });
});

test("another branch's members are not touched", async () => {
  const [other] = await db.insert(studentBranches).values({ name: "Other Branch", slug: `other-${Date.now()}` }).returning();
  await load([row(1)], true, other.id);
  await load([row(2)], true);
  assert.deepEqual(await statuses(), { 1: "active", 2: "active" });
});

test("the review page counts the same people before anything is saved", async () => {
  await load([row(1), row(2), row(3, "Arrears")], true);
  assert.deepEqual(await countLeftOut(db, branchId, [row(1)], "Member Number"), { missing: 1, paid: 2 });
  assert.deepEqual(await countLeftOut(db, branchId, [row(1), row(2)], "Member Number"), { missing: 0, paid: 2 });
  assert.equal(await countLeftOut(db, branchId, [row(1)], null), null);
});
