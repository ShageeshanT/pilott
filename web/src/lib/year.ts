import type { ChipColor } from "./constants";
import { onSriLankaClock, parseSriLanka } from "./time";

/** One year of the branch, "2026/27". It starts in the month set under Settings (July unless changed). */
export type BranchYear = {
  /** The calendar year it starts in. This is what goes in a link: ?year=2026. */
  start: number;
  label: string;
  from: Date;
  /** The first moment of the next year, so test with `date < to`. */
  to: Date;
};

export function branchYear(start: number, startMonth: number): BranchYear {
  const month = String(startMonth).padStart(2, "0");
  return {
    start,
    label: startMonth === 1 ? String(start) : `${start}/${String((start + 1) % 100).padStart(2, "0")}`,
    from: parseSriLanka(`${start}-${month}-01`)!,
    to: parseSriLanka(`${start + 1}-${month}-01`)!,
  };
}

/** The start year of the branch year a moment falls in. */
export function yearStartOf(d: Date, startMonth: number) {
  const s = onSriLankaClock(d);
  return s.getMonth() + 1 >= startMonth ? s.getFullYear() : s.getFullYear() - 1;
}

export function currentYear(startMonth: number) {
  return branchYear(yearStartOf(new Date(), startMonth), startMonth);
}

/** The year named in a link (?year=2025), or the current one when it is missing or makes no sense. */
export function yearFromParam(param: string | string[] | undefined, startMonth: number) {
  const now = currentYear(startMonth);
  const n = typeof param === "string" && /^\d{4}$/.test(param) ? Number(param) : now.start;
  return n >= 2015 && n <= now.start + 1 ? branchYear(n, startMonth) : now;
}

/** The current year and the ones before it, newest first, back to the first one with anything in it. */
export function yearsSince(first: Date | null, startMonth: number) {
  const now = currentYear(startMonth);
  const oldest = first ? Math.max(2015, Math.min(now.start, yearStartOf(first, startMonth))) : now.start;
  return Array.from({ length: now.start - oldest + 1 }, (_, i) => branchYear(now.start - i, startMonth));
}

// ---------- Standing ----------

/** Where someone's verified hours this year put them against the branch's goal. */
export type Standing = "premier" | "gold" | "active" | "none";

export const STANDINGS: Standing[] = ["premier", "gold", "active", "none"];

export function standingOf(hours: number, goal: number): Standing {
  if (hours <= 0) return "none";
  if (hours >= goal) return "premier";
  return hours * 2 >= goal ? "gold" : "active";
}

export const STANDING_LABELS: Record<Standing, string> = { premier: "Premier", gold: "Gold", active: "Active", none: "No hours yet" };
export const STANDING_COLORS: Record<Standing, ChipColor> = { premier: "indigo", gold: "amber", active: "mint", none: "zinc" };

/** What it takes to get there, for the line under a badge. */
export function standingHint(standing: Standing, goal: number) {
  if (standing === "premier") return `${goal} verified hours or more this year`;
  if (standing === "gold") return `At least half of the ${goal}-hour goal`;
  if (standing === "active") return "Has verified hours this year";
  return "No verified hours this year";
}
