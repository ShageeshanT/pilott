/**
 * The form the branch's volunteers filled in before Pilott: one row per person per event, everything
 * typed by hand. Nothing here touches the database.
 */

/** What can tell one person from another, tidied up. */
export type Keys = { emails: string[]; studentIds: string[]; memberNumbers: string[] };

export type FormAnswer = Keys & {
  /** When it was sent in, or null when the file does not say. */
  at: Date | null;
  name: string;
  phone: string | null;
  faculty: string | null;
  event: string;
  team: string;
  role: string;
};

export type FormPerson = Keys & {
  name: string;
  phone: string | null;
  faculty: string | null;
  /** One entry per event, with everything they did on it as one line. */
  seats: { event: string; role: string }[];
};

// ---------- Tidying up what was typed ----------

const squash = (v: string | null | undefined) => (v ?? "").replace(/\s+/g, " ").trim();

/** Excel keeps a long number as "123456789.0" or "1.23456789E8". */
function digitsOfNumber(v: string) {
  const s = v.trim();
  return /^\d(\.\d+)?e\+?\d+$/i.test(s) ? String(Math.round(Number(s))) : s.replace(/^(\d+)\.0+$/, "$1");
}

/** An IEEE member number without leading zeros, or null for "N/A", "I/A", "no" and other words. */
export function cleanFormNumber(v: string | null | undefined): string | null {
  const n = digitsOfNumber(v ?? "").replace(/[\s#-]/g, "").replace(/^0+/, "");
  return /^\d{6,10}$/.test(n) ? n : null;
}

/** "it 99 000 200", "IT99000200@my.sliit.lk" → "IT99000200". Null when it is not a registration number. */
export function cleanStudentId(v: string | null | undefined): string | null {
  const id = (v ?? "").replace(/@.*$/, "").replace(/[^0-9a-z]/gi, "").toUpperCase();
  return /^[A-Z]{2,4}\d{6,10}$/.test(id) ? id : null;
}

export function cleanEmail(v: string | null | undefined): string | null {
  const e = (v ?? "").replace(/\s+/g, "").toLowerCase();
  return /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/.test(e) ? e : null;
}

/** The registration number inside a SLIIT address. SLIIT gives these out, so the address proves the number. */
export function studentIdOfEmail(email: string): string | null {
  const m = email.trim().toLowerCase().match(/^([^@]+)@my\.sliit\.lk$/);
  return m ? cleanStudentId(m[1]) : null;
}

/** A name typed all in capitals, or without any, in the usual way. Other names stay as their owner wrote them. */
function cleanName(v: string) {
  const name = squash(v).slice(0, 120);
  if (name !== name.toUpperCase() && name !== name.toLowerCase()) return name;
  return name.toLowerCase().replace(/\p{L}[\p{L}\p{M}'’]*/gu, (w) => w[0].toUpperCase() + w.slice(1));
}

function cleanPhone(v: string | null | undefined): string | null {
  let p = squash(digitsOfNumber(v ?? "")).replace(/[^\d+() -]/g, "");
  // A number cell drops the first zero of 0770000000.
  if (/^7\d{8}$/.test(p)) p = `0${p}`;
  return p.replace(/\D/g, "").length >= 7 && p.length <= 30 ? p : null;
}

/** The form's own list says "Faulty of Computing". */
function cleanFaculty(v: string | null | undefined): string | null {
  const f = squash(v).replace(/^faulty\b/i, "Faculty");
  return f && !/^(n\/?a|none|-)$/i.test(f) ? f.slice(0, 120) : null;
}

/** A date cell counts days since 1900 on the sheet's own clock, which is Sri Lanka's. */
function cleanTime(v: string | null | undefined): Date | null {
  const s = squash(v);
  if (!s) return null;
  const d = /^\d+(\.\d+)?$/.test(s) ? new Date(Math.round((Number(s) - 25569) * 86_400_000) - 330 * 60_000) : new Date(s);
  return Number.isNaN(d.getTime()) || d.getUTCFullYear() < 2015 || d.getUTCFullYear() > 2100 ? null : d;
}

export const titleKey = (title: string) => squash(title).toLowerCase();

// ---------- Names ----------

/** The words of a name that say something. Initials are left out, unless there is nothing else. */
function words(name: string) {
  const all = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  const long = all.filter((w) => w.length >= 3);
  return [...new Set(long.length ? long : all)];
}

/**
 * The same word, give or take one letter in a longer one: "dissanayake" and "dissanayaka". Not a letter
 * added at the end, which is often another person: "Sachin" and "Sachini".
 */
function sameWord(a: string, b: string) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  const [x, y] = a.length >= b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < y.length && x[i] === y[i]) i++;
  if (i === y.length) return false;
  return x.slice(i + 1) === (x.length === y.length ? y.slice(i + 1) : y.slice(i));
}

const shared = (a: string[], b: string[]) => a.filter((w) => b.some((v) => sameWord(w, v))).length;

/** The two names have a word in common. */
export function namesTouch(a: string, b: string) {
  return shared(words(a), words(b)) > 0;
}

/** Everything in the shorter name is in the longer one: "Nimal Perera" and "W. A. Nimal Kumara Perera". */
export function sameName(a: string, b: string) {
  const [x, y] = [words(a), words(b)].sort((p, q) => p.length - q.length);
  return x.length > 0 && shared(x, y) === x.length;
}

// ---------- Who is who ----------

const overlap = (a: string[], b: string[]) => a.some((v) => b.includes(v));

/**
 * Whether two sets of answers are from one person. Two things in common are enough. With only one, the
 * names have to agree as well: a member number copied from a friend, or a form filled in for someone
 * else, must not hand one person's events to another.
 */
export function samePerson(a: Keys & { name: string }, b: Keys & { name: string }) {
  const email = overlap(a.emails, b.emails);
  const number = Number(overlap(a.studentIds, b.studentIds)) + Number(overlap(a.memberNumbers, b.memberNumbers));
  if (Number(email) + number >= 2) return true;
  if (email) return namesTouch(a.name, b.name);
  return number === 1 && sameName(a.name, b.name);
}

export const mergeKeys = (all: Keys[]): Keys => ({
  emails: [...new Set(all.flatMap((k) => k.emails))],
  studentIds: [...new Set(all.flatMap((k) => k.studentIds))],
  memberNumbers: [...new Set(all.flatMap((k) => k.memberNumbers))],
});

export const hasKeys = (k: Keys) => k.emails.length + k.studentIds.length + k.memberNumbers.length > 0;

/**
 * Takes out every email and number that stands under more than one person. It cannot say whose events
 * they are, so it must not open any of them. Answers how many were taken out.
 */
export function dropShared(people: Keys[]) {
  let dropped = 0;
  for (const field of ["emails", "studentIds", "memberNumbers"] as const) {
    const count = new Map<string, number>();
    for (const p of people) for (const v of new Set(p[field])) count.set(v, (count.get(v) ?? 0) + 1);
    for (const p of people) p[field] = p[field].filter((v) => count.get(v) === 1);
    dropped += [...count.values()].filter((n) => n > 1).length;
  }
  return dropped;
}

/** The answers of one person together, however they typed their name. */
export function groupPeople(answers: FormAnswer[]): FormPerson[] {
  const parent = answers.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  for (let i = 0; i < answers.length; i++) {
    for (let j = i + 1; j < answers.length; j++) if (samePerson(answers[i], answers[j])) parent[root(j)] = root(i);
  }
  const groups = new Map<number, FormAnswer[]>();
  answers.forEach((a, i) => groups.set(root(i), [...(groups.get(root(i)) ?? []), a]));
  return [...groups.values()].map((list) => {
    const byEvent = new Map<string, FormAnswer[]>();
    for (const a of list) byEvent.set(titleKey(a.event), [...(byEvent.get(titleKey(a.event)) ?? []), a]);
    return {
      ...mergeKeys(list),
      // The fullest way they wrote it.
      name: list.map((a) => a.name).reduce((best, n) => (n.length > best.length ? n : best)),
      phone: list.findLast((a) => a.phone)?.phone ?? null,
      faculty: list.findLast((a) => a.faculty)?.faculty ?? null,
      seats: [...byEvent.values()].map((on) => ({ event: on[0].event, role: roleText(on) })),
    };
  });
}

// ---------- Roles ----------

const SENIOR = ["chair", "vice", "lead", "co-lead", "other", "member"] as const;

function rankOfRole(role: string): (typeof SENIOR)[number] {
  const r = role.toLowerCase();
  // "Chairpersion" is in the form too.
  if (/\b(vice|co|deputy)\b.*chair/.test(r)) return "vice";
  if (/\bchair/.test(r)) return "chair";
  if (/\b(co|vice|deputy|assistant)\b.*(lead|head)/.test(r) || /\bcolead/.test(r)) return "co-lead";
  if (/\b(lead|leader|head)\b/.test(r)) return "lead";
  return !r || /\b(member|volunteer|n\/?a)\b/.test(r) ? "member" : "other";
}

/** On the branch's form "Chairperson" and "Vice Chair" were picked as the team, with "Lead" beside them. */
function rankOfAnswer(team: string, role: string) {
  const rank = rankOfRole(squash(team));
  return rank === "chair" || rank === "vice" ? rank : rankOfRole(squash(role));
}

/** "Program/Coordination" → "Program and coordination". Short names such as "PR" and "IT" keep their capitals. */
function teamName(raw: string) {
  const t = squash(raw.replace(/\s*[/&]\s*/g, " and ").replace(/\bteam\b/gi, " "));
  if (!t || /^(n and a|n\/?a|none|-)$/i.test(t)) return "";
  const plain = t.split(" ").map((w) => (/^[A-Z]{2,4}$/.test(w) ? w : w.toLowerCase())).join(" ");
  return plain[0].toUpperCase() + plain.slice(1);
}

function oneRole(teamRaw: string, roleRaw: string) {
  const rank = rankOfAnswer(teamRaw, roleRaw);
  const team = teamName(teamRaw);
  if (rank === "chair") return "Chairperson";
  if (rank === "vice") return "Vice Chair";
  // Not a team anyone was "a member of": it says what they did.
  if (/^journalists?$/i.test(team) && rank === "member") return "Journalist";
  if (rank === "other") return [squash(roleRaw), team && `${team} team`].filter(Boolean).join(", ");
  if (!team) return { lead: "Team lead", "co-lead": "Team co-lead", member: "Volunteer" }[rank];
  return `${team} team ${rank}`;
}

/** Everything someone did on one event as one line, the most senior first. Once per team. */
export function roleText(answers: { team: string; role: string }[]) {
  const seats = answers
    .map((a, i) => ({ i, text: oneRole(a.team, a.role), rank: SENIOR.indexOf(rankOfAnswer(a.team, a.role)), team: teamName(a.team).toLowerCase() }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i);
  const teams = new Set<string>();
  const out: string[] = [];
  for (const s of seats) {
    // "Finance team lead" and "Finance team member" on the same event: they led it.
    if (s.rank > 1 && s.team) {
      if (teams.has(s.team)) continue;
      teams.add(s.team);
    }
    if (!out.includes(s.text)) out.push(s.text);
  }
  // Someone with a named job was not also just "Volunteer".
  return (out.length > 1 ? out.filter((t) => t !== "Volunteer") : out).join(", ").slice(0, 200);
}

// ---------- The file ----------

const COLUMNS = {
  at: ["timestamp"],
  name: ["full name", "name"],
  studentId: ["registration"],
  memberNumber: ["membership number", "member number", "ieee number"],
  email: ["email", "e-mail"],
  phone: ["contact number", "phone", "mobile"],
  faculty: ["faculty"],
  event: ["volunteer opportunity", "opportunity"],
  team: ["assigned team"],
  role: ["role in project", "role"],
} as const;

/** One row per answer. `problem` says in plain words why the file can't be used. */
export function readAnswers(headers: string[], rows: Record<string, string>[]): { answers: FormAnswer[]; skipped: number; problem: string | null } {
  const used = new Set<string>();
  const col = Object.fromEntries(
    Object.entries(COLUMNS).map(([field, names]) => {
      const hit = names.map((n) => headers.find((h) => !used.has(h) && h.toLowerCase().includes(n))).find(Boolean) ?? null;
      if (hit) used.add(hit);
      return [field, hit];
    }),
  ) as Record<keyof typeof COLUMNS, string | null>;
  const missing = (["name", "event", "studentId", "memberNumber", "email", "team", "role"] as const).filter((f) => !col[f]);
  if (missing.length) return { answers: [], skipped: 0, problem: `This is not the volunteer form: there is no column for ${missing.map((f) => `"${COLUMNS[f][0]}"`).join(", ")}.` };

  const answers: FormAnswer[] = [];
  let skipped = 0;
  for (const row of rows) {
    const get = (f: keyof typeof COLUMNS) => (col[f] ? squash(row[col[f]]) : "");
    if (!get("name") || !get("event")) {
      skipped++;
      continue;
    }
    const list = (v: string | null) => (v ? [v] : []);
    answers.push({
      at: cleanTime(get("at")),
      name: cleanName(get("name")),
      emails: list(cleanEmail(get("email"))),
      studentIds: list(cleanStudentId(get("studentId"))),
      memberNumbers: list(cleanFormNumber(get("memberNumber"))),
      phone: cleanPhone(get("phone")),
      faculty: cleanFaculty(get("faculty")),
      event: get("event").slice(0, 200),
      team: get("team"),
      role: get("role"),
    });
  }
  return { answers, skipped, problem: null };
}
