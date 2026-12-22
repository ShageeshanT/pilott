import "server-only";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { awardNominations, awards, studentBranches, users } from "@/db/schema";
import { AWARD_CATEGORIES } from "./constants";
import { fullName } from "./utils";

/** One of the yearly awards people are nominated for, found by its title however it was typed. */
export function categoryByTitle(title: string) {
  const t = title.trim().toLowerCase();
  return AWARD_CATEGORIES.find((c) => c.title.toLowerCase() === t);
}

export const sameTitle = (title: string) => sql`lower(${awards.title}) = ${title.trim().toLowerCase()}`;

/**
 * Makes everyone else giving an award in this branch wait until this transaction is done, so two
 * tabs, or two people on the ExCom, cannot both hand out the same one.
 */
export async function lockAwards(tx: Db, branchId: string) {
  await tx.select({ id: studentBranches.id }).from(studentBranches).where(eq(studentBranches.id, branchId)).for("no key update");
}

/** Who already holds a yearly award, by name, or null while it is still open. */
export async function yearWinner(db: Db, branchId: string, title: string, year: number) {
  const [row] = await db
    .select({ firstName: users.firstName, lastName: users.lastName })
    .from(awards)
    .innerJoin(users, eq(users.id, awards.userId))
    .where(and(eq(awards.branchId, branchId), sameTitle(title), eq(awards.periodYear, year), isNull(awards.periodMonth)))
    .limit(1);
  return row ? fullName(row) : null;
}

type Race = { branchId: string; category: string; year: number };

function openIn(race: Race) {
  return and(eq(awardNominations.branchId, race.branchId), eq(awardNominations.category, race.category), eq(awardNominations.year, race.year), eq(awardNominations.status, "open"));
}

/** Once an award has a winner, their nominations are marked awarded and every other open name is set aside. */
export async function settleNominations(tx: Db, race: Race, winnerId: string) {
  const now = new Date();
  await tx.update(awardNominations).set({ status: "awarded", updatedAt: now }).where(and(openIn(race), eq(awardNominations.nomineeId, winnerId)));
  await tx.update(awardNominations).set({ status: "declined", updatedAt: now }).where(and(openIn(race), ne(awardNominations.nomineeId, winnerId)));
}

/** Sets one person aside for an award, whoever put them forward. Returns how many nominations that was. */
export async function setAside(tx: Db, race: Race, nomineeId: string) {
  const rows = await tx.update(awardNominations).set({ status: "declined", updatedAt: new Date() }).where(and(openIn(race), eq(awardNominations.nomineeId, nomineeId))).returning({ id: awardNominations.id });
  return rows.length;
}

/** An award taken back: the winner's nominations open again, so the ExCom can decide afresh. */
export async function reopenNominations(tx: Db, race: Race, winnerId: string) {
  await tx
    .update(awardNominations)
    .set({ status: "open", updatedAt: new Date() })
    .where(and(eq(awardNominations.branchId, race.branchId), eq(awardNominations.category, race.category), eq(awardNominations.year, race.year), eq(awardNominations.nomineeId, winnerId), eq(awardNominations.status, "awarded")));
}
