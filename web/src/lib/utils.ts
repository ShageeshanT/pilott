import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNow, isPast, isToday } from "date-fns";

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

export function fullName(u: { firstName: string | null; lastName: string | null }) {
  return [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || "Unnamed";
}

export function initials(u: { firstName: string | null; lastName: string | null }) {
  const a = u.firstName?.trim()?.[0] ?? "";
  const b = u.lastName?.trim()?.[0] ?? "";
  return (a + b).toUpperCase() || "?";
}

export function formatDate(d: Date | string | null | undefined, fmt = "d MMM yyyy") {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "—";
  return format(date, fmt);
}

export function formatDateTime(d: Date | string | null | undefined) {
  return formatDate(d, "d MMM yyyy, h:mm a");
}

export function formatRelative(d: Date | string | null | undefined) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "—";
  return formatDistanceToNow(date, { addSuffix: true });
}

/** For yyyy-mm-dd date columns: formatted as that calendar day, wherever the server or reader is. */
export function formatDay(d: string | null | undefined, fmt = "d MMM yyyy") {
  return d ? formatDate(`${d.slice(0, 10)}T00:00:00`, fmt) : "—";
}

/** For yyyy-mm-dd date columns. */
export function dueLabel(d: string | null | undefined) {
  if (!d) return null;
  const date = new Date(`${d}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  if (isToday(date)) return { text: "Today", tone: "warning" as const };
  if (isPast(date)) return { text: formatDate(date, "d MMM"), tone: "danger" as const };
  return { text: formatDate(date, "d MMM"), tone: "muted" as const };
}

export function pluralize(n: number, singular: string, plural = `${singular}s`) {
  return `${n} ${n === 1 ? singular : plural}`;
}

export function toDateTimeLocal(d: Date | string | null | undefined) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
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
