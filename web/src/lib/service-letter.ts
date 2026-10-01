import { SERVICE_LETTER_DELIVERY_DAYS, SERVICE_LETTER_MIN_ADVANCE_DAYS } from "./constants";

const DAY_MS = 86_400_000;

/** yyyy-mm-dd in local time (toISOString would shift the day for anyone east of UTC). */
export function dateKey(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The earliest "needed by" date a request made now may ask for. */
export function minNeededBy(from: Date = new Date()) {
  return dateKey(new Date(from.getTime() + SERVICE_LETTER_MIN_ADVANCE_DAYS * DAY_MS));
}

export function estimatedDelivery(from: Date = new Date()) {
  return dateKey(new Date(from.getTime() + SERVICE_LETTER_DELIVERY_DAYS * DAY_MS));
}

export type QueueState = "overdue" | "due_soon" | "on_track" | "closed";

/** Where a request stands against its promised delivery date, for the ExCom's queue. */
export function queueState(status: string, estimated: string, now: Date = new Date()): QueueState {
  if (status === "delivered" || status === "rejected") return "closed";
  const today = dateKey(now);
  if (estimated < today) return "overdue";
  if (estimated <= dateKey(new Date(now.getTime() + 2 * DAY_MS))) return "due_soon";
  return "on_track";
}
