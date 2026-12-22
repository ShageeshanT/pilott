import "server-only";
import { and, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { events, eventVolunteers } from "@/db/schema";
import { findPlace, placesOf } from "./event-places";

/**
 * Turns a request or an invitation into a seat, or says why it can't. Two people can go for the last
 * place at the same moment: locking the event makes the second one wait, and then see it is gone.
 */
export async function fillSeat(
  db: Db,
  seat: { id: string; eventId: string; status: "requested" | "invited"; role: string; invitedById?: string },
  full: (job: string) => string,
  /** One more reason to refuse, looked up in the same transaction. */
  refuse?: (tx: Db) => Promise<string | null>,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [now] = await tx.select({ rolesNeeded: events.rolesNeeded, closedAt: events.closedAt }).from(events).where(eq(events.id, seat.eventId)).for("no key update");
    if (!now) return "Event not found.";
    if (now.closedAt) return "This event is closed, so its people and hours are final. The SB ExCom can reopen it.";
    const no = await refuse?.(tx);
    if (no) return no;
    const taken = await tx.select({ role: eventVolunteers.role }).from(eventVolunteers).where(and(eq(eventVolunteers.eventId, seat.eventId), eq(eventVolunteers.status, "registered")));
    const job = findPlace(placesOf(now.rolesNeeded, taken.map((t) => t.role)), seat.role);
    if (job && !job.left) return full(job.role);
    const done = await tx
      .update(eventVolunteers)
      .set({ status: "registered", role: seat.role, ...(seat.invitedById ? { invitedById: seat.invitedById } : {}), updatedAt: new Date() })
      .where(and(eq(eventVolunteers.id, seat.id), eq(eventVolunteers.status, seat.status)))
      .returning({ id: eventVolunteers.id });
    return done.length ? null : "This was already answered.";
  });
}
