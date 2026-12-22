import type { EventStatus, RoleNeeded } from "@/db/schema";
import { DONE_EVENT_STATUSES } from "./constants";
import { dayKey, parseSriLanka } from "./time";
import { formatDay } from "./utils";

/** One job on an event: how many people it needs, and how many volunteers already have it. */
export type Place = { role: string; slots: number; taken: number; left: number };

const sameJob = (v: string) => v.trim().toLowerCase();

/** `takenRoles` is the job of every volunteer who is in (not the ones still asking or invited). */
export function placesOf(rolesNeeded: RoleNeeded[], takenRoles: string[]): Place[] {
  const counts = new Map<string, number>();
  for (const r of takenRoles) counts.set(sameJob(r), (counts.get(sameJob(r)) ?? 0) + 1);
  return rolesNeeded.map(({ role, slots }) => {
    const taken = counts.get(sameJob(role)) ?? 0;
    return { role, slots, taken, left: Math.max(0, slots - taken) };
  });
}

/** Someone extra in one job never fills a place in another, so this adds up the places, not the people. */
export function placeTotals(places: Place[]) {
  const needed = places.reduce((n, p) => n + p.slots, 0);
  const left = places.reduce((n, p) => n + p.left, 0);
  return { needed, left, filled: needed - left };
}

export function findPlace(places: Place[], role: string) {
  return places.find((p) => sameJob(p.role) === sameJob(role)) ?? null;
}

const DAY = 86_400_000;

/** The last day to join, as a volunteer reads it. Null when the organisers did not set one. */
export function joinDeadline(joinBy: string | null) {
  const last = parseSriLanka(joinBy?.slice(0, 10));
  const today = parseSriLanka(dayKey());
  if (!last || !today) return null;
  const days = Math.round((last.getTime() - today.getTime()) / DAY);
  if (days < 0) return { passed: true, soon: false, text: `Joining closed ${formatDay(joinBy, "d MMM")}` };
  const text = days === 0 ? "Closes today" : days === 1 ? "Closes tomorrow" : days <= 14 ? `Closes in ${days} days` : `Join by ${formatDay(joinBy, "d MMM")}`;
  return { passed: false, soon: days <= 3, text };
}

/** What to write where the date goes when an event has none. One that is over has nothing left to decide. */
export function noDate(status: EventStatus) {
  return DONE_EVENT_STATUSES.includes(status) ? "Date not added yet" : "Date to be decided";
}

export type EventTiming = "now" | "ahead" | "passed" | "undated";

/** Where an event stands against the clock. Without an end time it lasts until the end of its day. */
export function eventTiming(ev: { startsAt: Date | null; endsAt: Date | null }): EventTiming {
  if (!ev.startsAt) return "undated";
  const now = Date.now();
  if (ev.startsAt.getTime() > now) return "ahead";
  const end = ev.endsAt?.getTime() ?? parseSriLanka(dayKey(ev.startsAt))!.getTime() + DAY;
  return end >= now ? "now" : "passed";
}

/** How many events someone is on against the most the branch allows at once. A max of 0 means no limit. */
export type EventLimit = { count: number; max: number };

export const atLimit = (l: EventLimit) => l.max > 0 && l.count >= l.max;

/** "1 of 2 events". An organiser can add someone past the limit, so the count may be higher than it. */
export function limitLabel({ count, max }: EventLimit) {
  return count > max ? `${count} events, the limit is ${max}` : `${count} of ${max} events`;
}

/** Why this person can't ask to join, in words for them. Null when they can. The actions check again. */
export function whyNotJoin(ev: { startsAt: Date | null; endsAt: Date | null; joinBy: string | null }, places: Place[], limit: EventLimit): { title: string; text: string } | null {
  if (eventTiming(ev) === "passed") return { title: "The date has passed", text: "This event is not taking volunteers any more." };
  if (joinDeadline(ev.joinBy)?.passed) return { title: "Joining has closed", text: `The last day to join was ${formatDay(ev.joinBy, "d MMMM")}.` };
  if (places.length && placeTotals(places).left === 0) return { title: "All places are taken", text: "Look again later in case someone drops out." };
  if (atLimit(limit)) return { title: `You're on ${limitLabel(limit)}`, text: "That is the most at one time. Finish one first, or ask the organisers to add you." };
  return null;
}
