import { and, asc, desc, eq, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db/client";
import { awardNominations, roleAssignments, users } from "@/db/schema";
import { realPerson } from "@/lib/membership";
import { printedInstead } from "@/lib/pdf-text";
import { fullName } from "@/lib/utils";

/** What a card needs to show someone. No email: any member of the branch sees these. */
const faceColumns = {
  id: users.id,
  firstName: users.firstName,
  lastName: users.lastName,
  handle: users.handle,
  avatarUrl: users.avatarUrl,
  verifiedAt: users.verifiedAt,
  memberStatus: users.memberStatus,
};

const nominationColumns = {
  id: awardNominations.id,
  category: awardNominations.category,
  year: awardNominations.year,
  reason: awardNominations.reason,
  status: awardNominations.status,
  createdAt: awardNominations.createdAt,
};

/** The nominations one person made, newest first. */
export async function listMyNominations(branchId: string, userId: string) {
  const db = await getDb();
  return db
    .select({ nomination: nominationColumns, nominee: faceColumns })
    .from(awardNominations)
    .innerJoin(users, eq(users.id, awardNominations.nomineeId))
    .where(and(eq(awardNominations.branchId, branchId), eq(awardNominations.nominatedById, userId)))
    .orderBy(desc(awardNominations.createdAt));
}

/** Everyone's nominations with who made them. For the SB ExCom only: check isAdmin before calling. */
export async function listNominations(branchId: string) {
  const db = await getDb();
  const by = alias(users, "nominated_by");
  return db
    .select({ nomination: nominationColumns, nominee: faceColumns, by: { firstName: by.firstName, lastName: by.lastName } })
    .from(awardNominations)
    .innerJoin(users, eq(users.id, awardNominations.nomineeId))
    .innerJoin(by, eq(by.id, awardNominations.nominatedById))
    .where(eq(awardNominations.branchId, branchId))
    .orderBy(desc(awardNominations.year), asc(awardNominations.createdAt));
}

export type NominationRow = Awaited<ReturnType<typeof listNominations>>[number];

/** How many decisions are waiting. Several nominations of one person for one award are one decision. */
export async function openNominationCount(branchId: string) {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ category: awardNominations.category, year: awardNominations.year, nomineeId: awardNominations.nomineeId })
    .from(awardNominations)
    .where(and(eq(awardNominations.branchId, branchId), eq(awardNominations.status, "open")));
  return rows.length;
}

/** What a certificate would call the people whose own name it cannot print. For the SB ExCom: the stand-in can be an email. */
export async function certificateNames(branchId: string) {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ id: users.id, firstName: users.firstName, lastName: users.lastName, handle: users.handle, email: users.email, ieeeMemberId: users.ieeeMemberId })
    .from(roleAssignments)
    .innerJoin(users, eq(users.id, roleAssignments.userId))
    .where(and(eq(roleAssignments.branchId, branchId), realPerson, eq(users.isOwner, false)));
  return printedInstead(rows);
}

/**
 * Who can be picked for an award: everyone in the branch but the person picking. Two people with the
 * same name are told apart by @handle, never by email, since any member can open this list.
 */
export async function awardPeople(branchId: string, exceptUserId: string) {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ id: users.id, firstName: users.firstName, lastName: users.lastName, handle: users.handle })
    .from(roleAssignments)
    .innerJoin(users, eq(users.id, roleAssignments.userId))
    .where(and(eq(roleAssignments.branchId, branchId), realPerson, eq(users.isOwner, false), ne(users.id, exceptUserId)))
    .orderBy(asc(users.firstName), asc(users.lastName));
  return rows.map((p) => ({ id: p.id, label: p.handle ? `${fullName(p)} (@${p.handle})` : fullName(p) }));
}
