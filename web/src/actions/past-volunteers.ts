"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { pastVolunteers, users } from "@/db/schema";
import { fail, idOf, SIGNED_OUT, succeed, type ActionState } from "@/lib/action-state";
import { logActivity } from "@/lib/activity";
import { getCurrentUser } from "@/lib/auth";
import { NO_ID } from "@/lib/ids";
import { inBranch } from "@/lib/membership";
import { linkPastVolunteer } from "@/lib/past-volunteering";
import { canManageBranch } from "@/lib/permissions";
import { fullName, pluralize } from "@/lib/utils";

/**
 * The SB ExCom says which account belongs to someone from the old volunteer form, when they signed up
 * with another address than the one they wrote there. All of their events move, not only this one.
 */
export async function linkToAccount(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const db = await getDb();
  const [waiting] = await db.select().from(pastVolunteers).where(eq(pastVolunteers.id, idOf(fd, "volunteerId") || NO_ID)).limit(1);
  // The same answer for a wrong id and for someone else's branch.
  if (!waiting || !canManageBranch(me, waiting.branchId)) return fail("Only the SB ExCom can link someone to an account.");
  const userId = idOf(fd, "userId");
  if (!userId) return fail("Pick a person.", { userId: "Required" });
  const [person] = await db.select({ firstName: users.firstName, lastName: users.lastName, isOwner: users.isOwner }).from(users).where(eq(users.id, userId)).limit(1);
  if (!person || !(await inBranch(db, userId, waiting.branchId))) return fail("That person is not part of this branch yet.", { userId: "Pick someone else" });
  if (person.isOwner) return fail("The Student Branch account has no volunteering record.", { userId: "Pick someone else" });

  const added = await linkPastVolunteer(db, waiting, userId);
  revalidatePath("/", "layout");
  if (added === null) return fail(`${waiting.fullName} has an account by now, so there is nothing left to link.`);
  const name = fullName(person);
  await logActivity(db, { branchId: waiting.branchId, actorUserId: me.id, action: "oc.linked", entityType: "user", entityId: userId, summary: `${name} was linked to ${waiting.fullName} from the volunteer form (${pluralize(added, "event")})` });
  return succeed(added ? `${name} now has ${pluralize(added, "more event")} on their record.` : `Linked. ${name} already had those events.`);
}
