"use server";

import { revalidatePath } from "next/cache";
import { hoursToVerify } from "@/data/hours";
import { getCurrentUser } from "@/lib/auth";
import { fail, idOf, SIGNED_OUT, str, strList, succeed, type ActionState } from "@/lib/action-state";
import { isInBranch } from "@/lib/permissions";
import { fullName, pluralize } from "@/lib/utils";
import { verifyFeedback, verifyHours } from "./volunteering";

/**
 * The Hours page can be open for a while, and people may edit their feedback until it is verified.
 * Each row is sent as "id:stamp"; a row whose stamp moved is held back so the new numbers are read first.
 */
async function stillAsSeen(fd: FormData) {
  const me = await getCurrentUser();
  if (!me) return { error: SIGNED_OUT };
  const branchId = idOf(fd, "branchId");
  if (!branchId || !isInBranch(me, branchId)) return { error: "Not allowed." };
  const seen = [...new Set(strList(fd, "seen"))];
  if (!seen.length) return { error: "Pick at least one." };
  const waiting = new Map((await hoursToVerify(branchId, me)).map((r) => [r.id, r]));
  const same: string[] = [];
  const changed: string[] = [];
  let gone = 0;
  for (const entry of seen) {
    const [id, stamp] = entry.split(":");
    const row = waiting.get(id);
    if (!row) gone++;
    else if (row.stamp === stamp) same.push(id);
    else changed.push(fullName(row.person));
  }
  return { same, changed, gone };
}

const changedText = (names: string[]) =>
  names.length === 1 ? `${names[0]} changed their feedback after you opened this page. Have another look, then verify.` : `${names.length} people changed their feedback after you opened this page. Have another look, then verify.`;

const GONE = "Already verified, or no longer yours to check.";

/** Verifies the ticked rows as they are shown on the page. */
export async function verifySeenHours(fd: FormData): Promise<ActionState> {
  const check = await stillAsSeen(fd);
  if ("error" in check) return fail(check.error!);
  const { same, changed, gone } = check;
  if (!same.length) {
    revalidatePath("/", "layout");
    return fail(changed.length ? changedText(changed) : GONE);
  }
  const ids = new FormData();
  for (const id of same) ids.append("feedbackId", id);
  for (const seen of strList(fd, "seen")) ids.append("seen", seen);
  const res = await verifyHours(ids);
  if (!res?.ok) return res;
  const notes = [res.message, changed.length ? changedText(changed) : null, gone ? `${pluralize(gone, "entry was", "entries were")} already done.` : null];
  return succeed(notes.filter(Boolean).join(" "));
}

/** The full check: corrected hours, a recommendation, and the ExCom's private rating. */
export async function verifySeenFeedback(prev: ActionState, fd: FormData): Promise<ActionState> {
  const check = await stillAsSeen(fd);
  if ("error" in check) return fail(check.error!);
  if (!check.same.length) {
    revalidatePath("/", "layout");
    return fail(check.changed.length ? changedText(check.changed) : GONE);
  }
  // Only the row that was just checked goes on, whatever else the form carried.
  const one = new FormData();
  one.set("feedbackId", check.same[0]);
  one.set("seen", strList(fd, "seen").find((s) => s.startsWith(check.same[0])) ?? "");
  for (const key of ["hours", "excomComment", "performanceRating", "leadershipPoll"]) one.set(key, str(fd, key));
  return verifyFeedback(prev, one);
}
