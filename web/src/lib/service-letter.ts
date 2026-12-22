import { SERVICE_LETTER_DELIVERY_DAYS } from "./constants";
import { dayKey } from "./time";

const DAY_MS = 86_400_000;

/** When the ExCom should have a letter ready, about two weeks after the request. */
export function estimatedDelivery(from: Date = new Date()) {
  return dayKey(new Date(from.getTime() + SERVICE_LETTER_DELIVERY_DAYS * DAY_MS));
}

export type QueueState = "overdue" | "due_soon" | "on_track" | "closed";

/** Where a request stands against its promised delivery date, for the ExCom's queue. */
export function queueState(status: string, estimated: string, now: Date = new Date()): QueueState {
  if (status === "delivered" || status === "rejected") return "closed";
  const today = dayKey(now);
  if (estimated < today) return "overdue";
  if (estimated <= dayKey(new Date(now.getTime() + 2 * DAY_MS))) return "due_soon";
  return "on_track";
}
