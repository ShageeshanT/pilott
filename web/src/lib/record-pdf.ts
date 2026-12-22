import "server-only";
import { getVolunteerRecord, listPastPositions } from "@/data/volunteering";
import type { StudentBranch, User } from "@/db/schema";
import { hasBranchLogo } from "./chapter-logos";
import { awardPeriod, OPEN_EVENT_STATUSES } from "./constants";
import { buildDocument, pdfName, wrap, type Line } from "./pdf";
import { addTogether, printable, printableWords, printedEvent, printedName, printedTerm } from "./pdf-text";
import { formatDate, pluralize } from "./utils";

/**
 * A volunteering CV: positions, events with role and verified hours, awards and skills. Only what
 * the branch has on record goes in, and hours nobody verified are left out.
 */
export async function buildRecordPdf(
  user: Pick<User, "id" | "firstName" | "lastName" | "handle" | "email" | "ieeeMemberId" | "ieeeMemberNumber" | "degreeProgram" | "university">,
  branch: Pick<StudentBranch, "id" | "name" | "yearStartMonth">,
): Promise<{ filename: string; bytes: Uint8Array }> {
  const [record, former, { full: name }] = await Promise.all([getVolunteerRecord(user.id, branch.id), listPastPositions(user.id, branch.id), printedName(user)]);
  const branchName = printable(branch.name) ?? "IEEE Student Branch";
  const para = (text: string, gap = 0, bold = false): Line[] => wrap(text, { bold }).map((t, i) => ({ text: t, bold, gapBefore: i === 0 ? gap : 0 }));

  const lines: Line[] = wrap(name, { size: 18, bold: true }).map((text, i) => ({ text, size: 18, bold: true, gapBefore: i ? 6 : 0 }));
  const about = [printable(user.degreeProgram), printable(user.university), user.ieeeMemberId && user.ieeeMemberNumber ? `IEEE member number ${user.ieeeMemberNumber}` : null, user.email].filter(Boolean).join("  |  ");
  lines.push(...para(about, 6));

  /** A heading and its entries. The heading never sits alone at the foot of a page. */
  const section = (title: string, entries: Line[][]) => {
    const heading: Line = { text: title, size: 12.5, bold: true, gapBefore: 20 };
    entries.forEach((entry, i) => addTogether(lines, i === 0 ? [heading, ...entry] : entry));
  };

  const verifiedEvents = record.past.filter((e) => e.feedback?.status === "verified").length;
  const summary = [
    `Volunteer of the ${branchName}${record.joinedAt ? ` since ${formatDate(record.joinedAt, "MMMM yyyy")}` : ""}.`,
    record.past.length ? `${pluralize(record.past.length, "completed event")}${record.insights.totalHours ? `, ${pluralize(record.insights.totalHours, "verified hour")} on ${pluralize(verifiedEvents, "event")}` : ""}.` : "No completed events yet.",
  ].join(" ");
  section("Volunteering", [para(summary, 2)]);

  section("Positions", [
    ...record.standing.map((s) => ({ title: s.title, place: s.where, term: printedTerm(s.since, s.termEnd) })),
    ...former.map((p) => ({ title: p.title, place: p.place, term: printedTerm(p.startedOn, p.endedOn) })),
  ].map((p) => [...para(`${printable(p.title) ?? "Committee member"}, ${printable(p.place) ?? branchName}`, 3, true), ...(p.term ? para(p.term) : [])]));

  // An event nobody has approved yet is not something to put on a CV.
  const active = record.active.filter((e) => OPEN_EVENT_STATUSES.includes(e.event.status));
  section(
    "Events",
    [...active, ...record.past].map((e) => {
      const verified = e.feedback?.status === "verified" ? e.feedback : null;
      const teams = e.teams.map((t) => printable(t)).filter(Boolean).join(", ");
      const facts = [
        `${printable(e.role) ?? "Volunteer"}${teams ? ` (${teams})` : ""}`,
        e.event.startsAt ? formatDate(e.event.startsAt, "d MMMM yyyy") : null,
        e.chapterNames.map((c) => printable(c)).filter(Boolean).join(" and "),
        active.includes(e) ? "In progress" : verified ? pluralize(verified.hours, "verified hour") : null,
      ];
      const impact = verified ? printableWords(verified.impactStatement) : null;
      return [...para(printedEvent(e.event).title, 5, true), ...para(facts.filter(Boolean).join("  |  ")), ...(impact ? para(impact) : [])];
    }),
  );

  section("Awards", record.awards.map((a) => para(`${printable(a.title) ?? "Award for Volunteering"}, ${awardPeriod(a.periodMonth, a.periodYear, branch.yearStartMonth)}`, 2)));
  if (record.insights.skills.length) section("Skills", [para(record.insights.skills.join(", "), 2)]);

  return {
    filename: `${pdfName("volunteering-record", name)}.pdf`,
    bytes: buildDocument(lines, `From the records of the ${branchName}, ${formatDate(new Date(), "d MMMM yyyy")}`, `Volunteering record of ${name}`, hasBranchLogo(branch.name)),
  };
}
