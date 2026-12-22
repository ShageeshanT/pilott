import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { roleAssignments, serviceLetterRequests, studentBranches, users } from "@/db/schema";
import { getVolunteerRecord, listPastPositions } from "@/data/volunteering";
import { hasBranchLogo } from "./chapter-logos";
import { buildDocument, pdfName, wrap, type Line } from "./pdf";
import { addTogether, printable, printableWords, printedEvent, printedName, printedTerm } from "./pdf-text";
import { formatDate, pluralize } from "./utils";

/** How the purpose picked on the request reads in the letter. "General record" adds nothing. */
const PURPOSE_LINE: Record<string, string> = {
  "Higher education": "an application to higher education",
  "Employment or internship": "a job or internship application",
  Scholarship: "a scholarship application",
  "IEEE award nomination": "an IEEE award nomination",
};

/** Who signs: their name and seat on the SB ExCom. The branch account is the branch itself, so it signs as the committee. */
async function signature(userId: string | null, branchId: string) {
  if (!userId) return null;
  const db = await getDb();
  const [row] = await db
    .select({ firstName: users.firstName, lastName: users.lastName, handle: users.handle, email: users.email, ieeeMemberId: users.ieeeMemberId, position: roleAssignments.positionTitle })
    .from(users)
    .leftJoin(roleAssignments, and(eq(roleAssignments.userId, users.id), eq(roleAssignments.scopeType, "branch"), eq(roleAssignments.scopeId, branchId), eq(roleAssignments.role, "excom")))
    .where(and(eq(users.id, userId), eq(users.isOwner, false)))
    .limit(1);
  return row ? { name: (await printedName(row)).full, position: printable(row.position) } : null;
}

/**
 * The letter for one request: who, which events, in what role, with the hours and words the ExCom
 * verified. Until it is ready, `previewBy` is who would be signing it.
 */
export async function buildServiceLetterPdf(requestId: string, previewBy?: string): Promise<{ filename: string; bytes: Uint8Array } | null> {
  const db = await getDb();
  const [row] = await db
    .select({ request: serviceLetterRequests, user: users, branch: studentBranches })
    .from(serviceLetterRequests)
    .innerJoin(users, eq(users.id, serviceLetterRequests.userId))
    .innerJoin(studentBranches, eq(studentBranches.id, serviceLetterRequests.branchId))
    .where(eq(serviceLetterRequests.id, requestId))
    .limit(1);
  if (!row) return null;
  const { request, user, branch } = row;
  const issued = request.status === "ready" || request.status === "delivered";

  const [record, former, signer, person] = await Promise.all([
    getVolunteerRecord(user.id, branch.id),
    listPastPositions(user.id, branch.id),
    signature(issued ? request.processedById : (previewBy ?? null), branch.id),
    printedName(user),
  ]);
  const covers = request.eventId ? [request.eventId] : request.eventIds;
  const covered = record.past.filter((e) => covers.includes(e.event.id));
  const hoursOn = (e: (typeof covered)[number]) => (e.feedback?.status === "verified" ? e.feedback.hours : 0);
  const hours = covered.reduce((sum, e) => sum + hoursOn(e), 0);

  const { full: name, first } = person;
  const branchName = printable(branch.name) ?? "IEEE Student Branch";
  const university = printable(branch.university);
  const logo = hasBranchLogo(branch.name);
  const roleOf = (e: (typeof covered)[number]) => printable(e.role) ?? "Volunteer";
  const organisers = (e: (typeof covered)[number]) => e.chapterNames.map((c) => printable(c)).filter(Boolean).join(" and ");
  const one = covered.length === 1 ? covered[0] : null;
  const para = (text: string, gap: number, bold = false): Line[] => wrap(text, { bold }).map((t, i) => ({ text: t, bold, gapBefore: i === 0 ? gap : 0 }));

  const lines: Line[] = [
    { text: branchName, size: logo ? 11.5 : 16, bold: true },
    ...(university ? [{ text: university, size: 10 }] : []),
    // The day it was signed, however much later someone opens it.
    { text: formatDate(issued ? request.updatedAt : new Date(), "d MMMM yyyy"), gapBefore: 26 },
    { text: "Volunteer Appreciation Letter", size: 14, bold: true, gapBefore: 22 },
    { text: "To whom it may concern,", gapBefore: 16 },
  ];
  // Only a number the roster confirmed: the letter is the branch vouching for it.
  const member = user.ieeeMemberId && user.ieeeMemberNumber ? ` (IEEE member number ${user.ieeeMemberNumber})` : "";
  const intro = one
    ? `This is to appreciate ${name}${member} for volunteering with the ${branchName} at ${printedEvent(one.event).inline}${one.event.startsAt ? ` on ${formatDate(one.event.startsAt, "d MMMM yyyy")}` : ""}${
        organisers(one) ? `, organised by ${organisers(one)}` : ""
      }. ${first}'s role was ${roleOf(one)}${one.teams.length ? ` on the ${one.teams.map((t) => printable(t) ?? "event").join(" and ")} team` : ""}${hours ? `, with ${pluralize(hours, "verified hour")} of work` : ""}.`
    : `This is to certify that ${name}${member} has served as a volunteer of the ${branchName}${record.joinedAt ? ` since ${formatDate(record.joinedAt, "MMMM yyyy")}` : ""}. During this time ${first} contributed to ${pluralize(covered.length, "event")}${
        hours ? `, with ${pluralize(hours, "verified volunteer hour")}` : ""
      }, as set out below.`;
  lines.push(...para(intro, 10));

  if (one) {
    const words = one.feedback?.status === "verified" ? printableWords(one.feedback.excomComment) : null;
    if (words) addTogether(lines, [{ text: "From the committee", size: 11.5, bold: true, gapBefore: 18 }, ...para(`"${words}"`, 4)]);
  } else {
    const positions = [
      ...record.standing.map((s) => ({ title: s.title, place: s.where, term: printedTerm(s.since, s.termEnd) })),
      ...former.map((p) => ({ title: p.title, place: p.place, term: printedTerm(p.startedOn, p.endedOn) })),
    ];
    positions.forEach((p, i) => {
      const line = para([`${printable(p.title) ?? "Committee member"}, ${printable(p.place) ?? branchName}`, p.term].filter(Boolean).join("  |  "), i === 0 ? 2 : 0);
      addTogether(lines, i === 0 ? [{ text: "Positions held", size: 11.5, bold: true, gapBefore: 18 }, ...line] : line);
    });

    const heading: Line = { text: "Events", size: 11.5, bold: true, gapBefore: 18 };
    if (!covered.length) lines.push(heading, { text: "None of the events on this request are on record any more." });
    covered.forEach((e, i) => {
      const words = e.feedback?.status === "verified" ? printableWords(e.feedback.excomComment) : null;
      const teams = e.teams.map((t) => printable(t)).filter(Boolean).join(", ");
      const entry = [
        ...para(`${i + 1}. ${printedEvent(e.event).title}`, i === 0 ? 2 : 8, true),
        ...para([e.event.startsAt ? formatDate(e.event.startsAt, "d MMMM yyyy") : null, organisers(e) || branchName].filter(Boolean).join("  |  "), 0),
        ...para([`Role: ${roleOf(e)}${teams ? ` (${teams})` : ""}`, hoursOn(e) ? `Verified hours: ${hoursOn(e)}` : null].filter(Boolean).join("  |  "), 0),
        ...(words ? para(`"${words}"`, 0) : []),
      ];
      addTogether(lines, i === 0 ? [heading, ...entry] : entry);
    });
  }

  const purpose = request.purpose ? PURPOSE_LINE[request.purpose] : undefined;
  if (purpose) lines.push(...para(`${first} asked for this letter to support ${purpose}.`, 18));
  addTogether(lines, [
    ...para(`We thank ${first} for this service and are glad to recommend ${name} on the strength of it.`, 18),
    { text: "Yours sincerely,", gapBefore: 18 },
    { text: signer?.name ?? "Executive Committee", bold: true, gapBefore: 30 },
    ...(signer?.position ? [{ text: signer.position }] : []),
    { text: branchName },
  ]);

  const about = one && printedEvent(one.event).named ? printedEvent(one.event).title : request.year;
  return {
    filename: `${pdfName("appreciation-letter", name, about)}.pdf`,
    bytes: buildDocument(lines, `Issued by the ${branchName} through Pilott`, `Appreciation letter for ${name}`, logo),
  };
}
