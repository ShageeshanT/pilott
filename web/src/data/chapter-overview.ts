import { and, count, eq, gte, inArray, lt, ne, notInArray, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db/client";
import { eventChapters, events, ieeeMembers, volunteerFeedback } from "@/db/schema";
import { DONE_EVENT_STATUSES } from "@/lib/constants";
import { hasSociety } from "@/lib/societies";
import type { BranchYear } from "@/lib/year";

export type ChapterNumbers = {
  /** People on the IEEE roster who belong to this society. Null when the branch has no roster yet. */
  members: number | null;
  /** Events of the year, without proposals and cancelled ones. An event two chapters run counts for both. */
  events: number;
  /** Verified volunteer hours on those events. */
  hours: number;
  /** Events that are over, and how many of them are ticked as reported on vTools. */
  finished: number;
  onVtools: number;
};

// The same two rules the Reports page uses, so the numbers agree.
export const heldAt = sql`coalesce(${events.startsAt}, ${events.reportSubmittedAt}, ${events.createdAt})`;
const workedAt = sql`coalesce(${events.startsAt}, ${volunteerFeedback.submittedAt})`;

export function within(moment: SQL, year: BranchYear) {
  return and(gte(moment, year.from.toISOString()), lt(moment, year.to.toISOString()))!;
}

/** One branch year in numbers, for each of these chapters, by chapter id. */
export async function chapterNumbers(branchId: string, chapters: { id: string; society: string }[], year: BranchYear): Promise<Map<string, ChapterNumbers>> {
  if (!chapters.length) return new Map();
  const db = await getDb();
  const mine = inArray(
    eventChapters.chapterId,
    chapters.map((c) => c.id),
  );
  const finished = inArray(events.status, DONE_EVENT_STATUSES);
  const [roster, held, worked] = await Promise.all([
    db
      .select({ societies: ieeeMembers.societies, n: count() })
      .from(ieeeMembers)
      .where(and(eq(ieeeMembers.branchId, branchId), ne(ieeeMembers.status, "inactive")))
      .groupBy(ieeeMembers.societies),
    db
      .select({
        chapterId: eventChapters.chapterId,
        events: count(),
        finished: sql<number>`(count(*) filter (where ${finished}))::int`,
        onVtools: sql<number>`(count(*) filter (where ${finished} and ${events.closeout} @> '["vtools"]'::jsonb))::int`,
      })
      .from(eventChapters)
      .innerJoin(events, eq(events.id, eventChapters.eventId))
      .where(and(mine, eq(events.branchId, branchId), notInArray(events.status, ["proposed", "cancelled"]), within(heldAt, year)))
      .groupBy(eventChapters.chapterId),
    db
      .select({ chapterId: eventChapters.chapterId, hours: sql<number>`coalesce(sum(${volunteerFeedback.hours}), 0)::int` })
      .from(volunteerFeedback)
      .innerJoin(events, eq(events.id, volunteerFeedback.eventId))
      .innerJoin(eventChapters, eq(eventChapters.eventId, events.id))
      .where(and(mine, eq(volunteerFeedback.branchId, branchId), eq(volunteerFeedback.status, "verified"), within(workedAt, year)))
      .groupBy(eventChapters.chapterId),
  ]);

  return new Map(
    chapters.map((c) => {
      const e = held.find((r) => r.chapterId === c.id);
      return [
        c.id,
        {
          members: roster.length ? roster.reduce((n, r) => n + (hasSociety(r.societies, c.society) ? r.n : 0), 0) : null,
          events: e?.events ?? 0,
          hours: worked.find((r) => r.chapterId === c.id)?.hours ?? 0,
          finished: e?.finished ?? 0,
          onVtools: e?.onVtools ?? 0,
        },
      ];
    }),
  );
}
