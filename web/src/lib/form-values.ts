import type { Chapter, Event, StudentBranch, Task, Team } from "@/db/schema";
import { toDateTimeLocal } from "./utils";

/**
 * What a form shows for a row, field by field. An edit form carries these along as it was opened
 * (<AsOpened>), and the action compares them with the row as it is now (keepOthers).
 */
export type FormValues = Record<string, string | string[]>;

export function eventValues(e: Event, chapterIds: string[]): FormValues {
  return {
    title: e.title,
    type: e.type,
    chapterIds,
    description: e.description ?? "",
    startsAt: toDateTimeLocal(e.startsAt),
    endsAt: toDateTimeLocal(e.endsAt),
    venue: e.venue ?? "",
    isOnline: e.isOnline ? "on" : "",
    budgetEstimate: e.budgetEstimate ?? "",
    leadUserId: e.leadUserId ?? "",
    chairNames: e.chairNames.join(", "),
    joinBy: e.joinBy ?? "",
    estimatedHours: e.estimatedHours ? String(e.estimatedHours) : "",
    albumUrl: e.albumUrl ?? "",
    roles: roleRows(e.rolesNeeded.map((r) => [r.role, String(r.slots)])),
  };
}

/** The "Volunteers needed" rows as one value: they only make sense together. */
export function roleRows(rows: [name: string, slots: string][]) {
  return JSON.stringify(rows.map(([name, slots]) => [name.trim(), slots.trim() || "1"]).filter(([name]) => name));
}

export function taskValues(t: Task): FormValues {
  return {
    title: t.title,
    description: t.description ?? "",
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate ?? "",
    assigneeUserId: t.assigneeUserId ?? "",
    eventId: t.eventId ?? "",
    teamId: t.teamId ?? "",
  };
}

export const teamValues = (t: Pick<Team, "name" | "description" | "color">): FormValues => ({ name: t.name, description: t.description ?? "", color: t.color });

export const chapterValues = (c: Pick<Chapter, "name" | "description">): FormValues => ({ name: c.name, description: c.description ?? "" });

export function branchValues(b: StudentBranch): FormValues {
  return {
    name: b.name,
    slug: b.slug,
    university: b.university ?? "",
    ieeeCode: b.ieeeCode ?? "",
    registryMatch: b.registryMatch ?? "",
    websiteUrl: b.websiteUrl ?? "",
    logoUrl: b.logoUrl ?? "",
    description: b.description ?? "",
    hoursGoal: String(b.hoursGoal),
    maxActiveEvents: String(b.maxActiveEvents),
    yearStartMonth: String(b.yearStartMonth),
  };
}

/** One text to compare by. Ids have no order, and browsers send line breaks their own way. */
function flat(key: string, value: string | string[]) {
  const list = (Array.isArray(value) ? value : [value]).map((v) => String(v).replace(/\r\n?/g, "\n").trim()).filter(Boolean);
  return JSON.stringify(key.endsWith("Ids") ? list.sort() : list);
}

/**
 * Two people can have the same form open. A field this person left as it was takes what someone
 * else has saved in the meantime, instead of putting the old text back. A field both of them
 * changed gets the newer one; its name is returned so the message can say so.
 */
export function keepOthers(fd: FormData, now: FormValues) {
  const kept: string[] = [];
  const replaced: string[] = [];
  let was: FormValues | null = null;
  try {
    was = JSON.parse(String(fd.get("was") ?? "null"));
  } catch {
    // Not from our form. Then there is nothing to compare with.
  }
  if (!was || typeof was !== "object") return { kept, replaced };
  for (const [key, value] of Object.entries(now)) {
    if (!Object.hasOwn(was, key)) continue;
    const before = flat(key, was[key]);
    const current = flat(key, value);
    const mine = flat(key, fd.getAll(key).map(String));
    if (before === current || mine === current) continue;
    if (mine !== before) {
      replaced.push(key);
      continue;
    }
    fd.delete(key);
    for (const v of Array.isArray(value) ? value : [value]) if (v) fd.append(key, v);
    kept.push(key);
  }
  return { kept, replaced };
}

const listed = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]);

/** What to tell the person after a save that met someone else's. Empty when it did not. */
export function mergeNote({ kept, replaced }: ReturnType<typeof keepOthers>, labels: Record<string, string>) {
  const name = (key: string) => labels[key] ?? key;
  return [
    kept.length ? `Someone else changed the ${listed(kept.map(name))} while you were editing, and that was kept.` : "",
    replaced.length ? `Someone else had also just changed the ${listed(replaced.map(name))}. Yours is the one saved, so check it with them.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}
