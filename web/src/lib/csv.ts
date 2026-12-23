import Papa from "papaparse";
import type { MembershipStatus } from "@/db/schema";

export const IMPORT_FIELDS = [
  { key: "memberNumber", label: "IEEE member number", required: true },
  { key: "email", label: "Email", required: false },
  { key: "firstName", label: "First name", required: false },
  { key: "lastName", label: "Last name", required: false },
  { key: "fullName", label: "Full name (if not split)", required: false },
  { key: "grade", label: "Grade", required: false },
  { key: "status", label: "Membership status", required: false },
  { key: "paidThrough", label: "Paid through / renew year", required: false },
  { key: "region", label: "Region", required: false },
  { key: "section", label: "Section", required: false },
  { key: "studentBranchName", label: "Student branch", required: false },
  { key: "studentBranchCode", label: "Student branch code", required: false },
  { key: "university", label: "School / university", required: false },
  { key: "program", label: "Programme", required: false },
  { key: "degree", label: "Degree", required: false },
  { key: "graduationDate", label: "Proposed graduation", required: false },
  { key: "fieldOfStudy", label: "Field of study", required: false },
  { key: "studentType", label: "Student type", required: false },
  { key: "societies", label: "Society memberships", required: false },
  { key: "groups", label: "Affinity / special interest groups", required: false },
] as const;

export type ImportFieldKey = (typeof IMPORT_FIELDS)[number]["key"];
export type ColumnMapping = Partial<Record<ImportFieldKey, string | null>>;

const ALIASES: Record<ImportFieldKey, string[]> = {
  memberNumber: [
    "member number",
    "member/customer number",
    "member customer number",
    "customer number",
    "member id",
    "ieee member number",
    "ieee number",
    "membership number",
    "member no",
    "member #",
    "memberno",
    "cust no",
  ],
  email: ["email", "e-mail", "email address", "primary email", "e-mail address", "mail"],
  firstName: ["first name", "firstname", "given name", "first"],
  lastName: ["last name", "lastname", "surname", "family name", "last"],
  fullName: ["name", "full name", "member name"],
  grade: ["grade", "member grade", "membership grade"],
  status: ["ieee status", "status", "membership status", "member status", "paid status", "active status"],
  paidThrough: ["renew year", "renewal year", "paid through", "paid thru", "paid through date", "renewal date", "expiration date", "expiry", "membership expiry"],
  region: ["school region", "region", "region code"],
  section: ["school section", "section", "section name"],
  studentBranchName: ["student branch", "student branch name", "sb name", "branch", "branch name", "spo name"],
  studentBranchCode: ["student branch code", "sb code", "spo code", "branch code", "student branch id"],
  university: ["school name", "school", "university", "institution", "college"],
  program: ["program", "programme", "program name", "major"],
  degree: ["degree", "degree name"],
  graduationDate: ["proposed graduation date", "graduation date", "expected graduation", "graduation"],
  fieldOfStudy: ["field of study", "field"],
  studentType: ["student type"],
  societies: ["active society list", "society memberships", "societies", "society", "technical societies", "society membership", "memberships"],
  groups: ["special interest group list", "affinity groups", "special interest groups", "sig list"],
};

function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/[_\-./]+/g, " ")
    .replace(/[^a-z0-9# ]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Guess which column feeds which field: exact alias matches for every field first, then "contains" for what is left. */
export function autoMap(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const used = new Set<string>();
  const normalized = headers.map((h) => ({ raw: h, n: norm(h) }));

  for (const field of IMPORT_FIELDS) {
    mapping[field.key] = null;
    for (const a of ALIASES[field.key]) {
      const hit = normalized.find((h) => !used.has(h.raw) && h.n === a);
      if (hit) {
        mapping[field.key] = hit.raw;
        used.add(hit.raw);
        break;
      }
    }
  }
  for (const field of IMPORT_FIELDS) {
    // "Name" is too generic to match by substring (it would grab "School Name").
    if (mapping[field.key] || field.key === "fullName") continue;
    const hit = normalized.find((h) => !used.has(h.raw) && ALIASES[field.key].some((a) => a.length > 3 && h.n.includes(a)));
    if (hit) {
      mapping[field.key] = hit.raw;
      used.add(hit.raw);
    }
  }
  return mapping;
}

/** What bytes 80 to 9F mean in Windows-1252. The five it leaves empty stay as they are. */
const WINDOWS_1252 = [..."€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ"];

/**
 * The text of an uploaded file, whatever it was saved as. IEEE's "Detailed View" export is called .csv
 * but is UTF-16 with tabs, and Excel on Windows saves its own old alphabet. The mark at the start of
 * the file decides; without one, a zero in every second byte means UTF-16.
 */
export function decodeText(bytes: Uint8Array): string {
  const read = (encoding: string) => new TextDecoder(encoding).decode(bytes);
  let text: string;
  if (bytes[0] === 0xff && bytes[1] === 0xfe) text = read("utf-16le");
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) text = read("utf-16be");
  else {
    const start = bytes.subarray(0, 4096);
    const pairs = Math.floor(start.length / 2);
    let zeroFirst = 0;
    let zeroSecond = 0;
    for (let i = 0; i < pairs * 2; i += 2) {
      if (start[i] === 0) zeroFirst++;
      if (start[i + 1] === 0) zeroSecond++;
    }
    if (zeroSecond > pairs / 2 && zeroFirst < pairs / 10) text = read("utf-16le");
    else if (zeroFirst > pairs / 2 && zeroSecond < pairs / 10) text = read("utf-16be");
    else {
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch {
        // Some versions of Node 24 leave the letters 80 to 9F (curly quotes, dashes, €) as control characters.
        text = read("windows-1252").replace(/[\u0080-\u009f]/g, (c) => WINDOWS_1252[c.charCodeAt(0) - 0x80]);
      }
    }
  }
  // Postgres refuses a NUL anywhere in a text.
  return text.replace(/\0/g, "");
}

/** A picture, a PDF or an old .xls called .csv: read as text it is full of control characters. */
export function looksBinary(text: string) {
  return /[\u0001-\u0008\u000e-\u001a\u001c-\u001f]/.test(text.slice(0, 4096));
}

export function parseCsv(text: string) {
  const result = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });
  const headers = (result.meta.fields ?? []).filter((h) => h.length > 0);
  return { headers, rows: result.data, errors: result.errors.map((e) => `Row ${e.row ?? "?"}: ${e.message}`) };
}

/** Rows → CSV text, so spreadsheets can flow through the same import pipeline as CSV uploads. */
export function toCsv(headers: string[], rows: Record<string, string>[]) {
  return Papa.unparse({ fields: headers, data: rows.map((r) => headers.map((h) => r[h] ?? "")) });
}

export function normalizeStatus(raw: string | null | undefined): MembershipStatus {
  const s = (raw ?? "").toLowerCase().trim();
  if (!s) return "unknown";
  if (/(^|\b)(active|paid|current|good standing|renewed|yes|y)(\b|$)/.test(s)) return "active";
  if (/arrear|unpaid|lapsed|expired|due|pending|no$/.test(s)) return "arrears";
  if (/inactive|resigned|deceased|cancel|terminated/.test(s)) return "inactive";
  return "unknown";
}

export function splitName(full: string) {
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  if (full.includes(",")) {
    const [last, first] = full.split(",").map((p) => p.trim());
    return { firstName: first ?? "", lastName: last ?? "" };
  }
  return { firstName: parts.slice(0, -1).join(" "), lastName: parts[parts.length - 1] };
}

export function cleanMemberNumber(v: string | null | undefined) {
  return (v ?? "").replace(/[^0-9a-z]/gi, "").trim();
}

export function readRow(row: Record<string, string>, mapping: ColumnMapping) {
  const get = (k: ImportFieldKey) => {
    const col = mapping[k];
    if (!col) return null;
    const v = row[col];
    return typeof v === "string" && v.trim().length ? v.trim() : null;
  };
  let firstName = get("firstName");
  let lastName = get("lastName");
  if (!firstName && !lastName) {
    const full = get("fullName");
    if (full) ({ firstName, lastName } = splitName(full));
  }
  const statusRaw = get("status");
  const societies = [get("societies"), get("groups")].filter(Boolean).join(", ") || null;
  return {
    memberNumber: cleanMemberNumber(get("memberNumber")),
    email: get("email")?.toLowerCase() ?? null,
    firstName,
    lastName,
    grade: get("grade"),
    statusRaw,
    status: normalizeStatus(statusRaw),
    paidThrough: get("paidThrough"),
    region: get("region"),
    section: get("section"),
    studentBranchName: get("studentBranchName"),
    studentBranchCode: get("studentBranchCode"),
    university: get("university"),
    program: get("program"),
    degree: get("degree"),
    graduationDate: get("graduationDate"),
    fieldOfStudy: get("fieldOfStudy"),
    studentType: get("studentType"),
    societies,
  };
}

/** "1-Mar-2028" / "2028-03-01" / "March 2028" → 2028 */
export function graduationYearOf(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const m = raw.match(/(19|20)\d{2}/);
  return m ? Number(m[0]) : null;
}
