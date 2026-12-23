import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNow } from "date-fns";
import { dayKey, onSriLankaClock, parseSriLanka } from "./time";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** "Dilini Jayasuriya · @dilini-jayasuriya", for a list where two people may share a name. */
export function nameAndHandle(u: { firstName: string; lastName: string; handle?: string | null }) {
  return u.handle ? `${fullName(u)} · @${u.handle}` : fullName(u);
}

export function fullName(u: { firstName: string | null; lastName: string | null }) {
  return [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || "Unnamed";
}

export function initials(u: { firstName: string | null; lastName: string | null }) {
  const a = u.firstName?.trim()?.[0] ?? "";
  const b = u.lastName?.trim()?.[0] ?? "";
  return (a + b).toUpperCase() || "?";
}

/** A moment as a date or time on Sri Lanka's clock, wherever the server or the reader is. */
export function formatDate(d: Date | string | null | undefined, fmt = "d MMM yyyy") {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "—";
  return format(onSriLankaClock(date), fmt);
}

export function formatDateTime(d: Date | string | null | undefined) {
  return formatDate(d, "d MMM yyyy, h:mm a");
}

/** When an event is. One stored at midnight has a day but no known time, so none is shown. */
export function formatWhen(d: Date | null | undefined, day = "d MMM yyyy") {
  if (!d) return "—";
  return formatDate(d, formatDate(d, "HH:mm") === "00:00" ? day : `${day}, h:mm a`);
}

export function formatRelative(d: Date | string | null | undefined) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "—";
  return formatDistanceToNow(date, { addSuffix: true });
}

/** For yyyy-mm-dd date columns: formatted as that calendar day. */
export function formatDay(d: string | null | undefined, fmt = "d MMM yyyy") {
  return formatDate(parseSriLanka(d?.slice(0, 10)), fmt);
}

/** For yyyy-mm-dd date columns. */
export function dueLabel(d: string | null | undefined) {
  const day = d?.slice(0, 10);
  if (!parseSriLanka(day)) return null;
  const today = dayKey();
  if (day === today) return { text: "Today", tone: "warning" as const };
  // "24 Dec" could be any year, and an old task is the one that most needs it said.
  return { text: formatDay(day, day!.slice(0, 4) === today.slice(0, 4) ? "d MMM" : "d MMM yyyy"), tone: day! < today ? ("danger" as const) : ("muted" as const) };
}

export function pluralize(n: number, singular: string, plural = `${singular}s`) {
  return `${n} ${n === 1 ? singular : plural}`;
}

/** A moment as the value of a date-and-time field, on Sri Lanka's clock. parseSriLanka reads it back. */
export function toDateTimeLocal(d: Date | string | null | undefined) {
  return d ? formatDate(d, "yyyy-MM-dd'T'HH:mm").replace("—", "") : "";
}

/** Stable pick from a palette based on a string (e.g. team id). */
export function pickColor<T>(palette: readonly T[], key: string): T {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return palette[h % palette.length];
}

/** "IEEE CS Student Branch Chapter of Sri Lanka Institute…" → "IEEE CS". Falls back to the first three words. */
export function chapterShort(name: string | null | undefined) {
  if (!name) return "";
  const m = name.match(/^IEEE\s+([A-Za-z-]+)/);
  if (m) return `IEEE ${m[1]}`;
  return name.split(/\s+/).slice(0, 3).join(" ");
}
