import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { serviceLetterRequests, studentBranches, users } from "@/db/schema";
import { getVolunteerRecord } from "@/data/volunteering";
import { formatDate, fullName, pluralize } from "./utils";

/**
 * A small PDF writer: A4 pages of left-aligned Helvetica text, nothing else. It keeps the service
 * letter free of a PDF dependency. The standard fonts only cover Latin-1, so text is folded to ASCII.
 */
const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN_X = 62;
const START_Y = 780;
const LINE_HEIGHT = 15;
const FOOTER_Y = 46;

type Line = { text: string; size?: number; bold?: boolean; gapBefore?: number };

function ascii(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeText(text: string) {
  return ascii(text).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function wrap(text: string, maxChars = 88): string[] {
  const out: string[] = [];
  let current = "";
  for (const word of ascii(text).split(" ").filter(Boolean)) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      out.push(current);
      current = word;
    } else current = next;
  }
  if (current) out.push(current);
  return out.length ? out : [""];
}

function paginate(lines: Line[]): Line[][] {
  const pages: Line[][] = [[]];
  let y = START_Y;
  for (const line of lines) {
    y -= line.gapBefore ?? 0;
    if (y < FOOTER_Y + 30) {
      pages.push([]);
      y = START_Y;
    }
    pages[pages.length - 1].push(line);
    y -= LINE_HEIGHT;
  }
  return pages;
}

function pageStream(lines: Line[], footer: string) {
  let y = START_Y;
  const out: string[] = [];
  for (const line of lines) {
    y -= line.gapBefore ?? 0;
    out.push(`BT /${line.bold ? "F2" : "F1"} ${line.size ?? 10.5} Tf ${MARGIN_X} ${y} Td (${escapeText(line.text)}) Tj ET`);
    y -= LINE_HEIGHT;
  }
  out.push(`0.6 G ${MARGIN_X} ${FOOTER_Y + 14} m ${PAGE_WIDTH - MARGIN_X} ${FOOTER_Y + 14} l S`);
  out.push(`BT /F1 8 Tf 0.4 g ${MARGIN_X} ${FOOTER_Y} Td (${escapeText(footer)}) Tj ET`);
  return out.join("\n");
}

function buildPdf(lines: Line[], footer: string): Uint8Array {
  const pages = paginate(lines);
  const fontRegular = 3 + pages.length * 2;
  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  ];
  pages.forEach((page, i) => {
    const content = pageStream(page, `${footer}  -  Page ${i + 1} of ${pages.length}`);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontRegular + 1} 0 R >> >> /Contents ${4 + i * 2} 0 R >>`,
    );
    objects.push(`<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`);
  });
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, i) => {
    offsets.push(Buffer.byteLength(body, "latin1"));
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(body, "latin1");
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Uint8Array(Buffer.from(body, "latin1"));
}

/** The letter for one request: who, which events, in what role, with the hours and words the ExCom verified. */
export async function buildServiceLetterPdf(requestId: string): Promise<{ filename: string; bytes: Uint8Array } | null> {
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

  const record = await getVolunteerRecord(user.id, branch.id);
  const covered = record.past.filter((e) => request.eventIds.includes(e.event.id));
  const hours = covered.reduce((sum, e) => sum + (e.feedback?.status === "verified" ? e.feedback.hours : 0), 0);
  // The Student Branch account is the branch itself, so a letter it processed is signed by the committee.
  const [signer] = request.processedById
    ? await db
        .select({ firstName: users.firstName, lastName: users.lastName })
        .from(users)
        .where(and(eq(users.id, request.processedById), eq(users.isOwner, false)))
        .limit(1)
    : [];

  const name = fullName(user);
  const one = covered.length === 1 ? covered[0] : null;
  const lines: Line[] = [
    { text: branch.name, size: 16, bold: true },
    ...(branch.university ? [{ text: branch.university, size: 10 }] : []),
    { text: formatDate(new Date(), "d MMMM yyyy"), gapBefore: 26 },
    { text: "Volunteer Appreciation Letter", size: 14, bold: true, gapBefore: 22 },
    { text: "To whom it may concern,", gapBefore: 16 },
  ];
  const intro = one
    ? `This is to appreciate ${name}${user.ieeeMemberNumber ? ` (IEEE member number ${user.ieeeMemberNumber})` : ""} for volunteering with the ${branch.name} at "${one.event.title}"${
        one.event.startsAt ? ` on ${formatDate(one.event.startsAt, "d MMMM yyyy")}` : ""
      }. ${user.firstName} served as ${one.role}${one.teams.length ? ` on the ${one.teams.join(" and ")} team` : ""}${
        one.chapterNames.length ? `, with ${one.chapterNames.join(" and ")}` : ""
      }${one.feedback?.status === "verified" ? `, for ${pluralize(one.feedback.hours, "verified hour")}` : ""}.`
    : `This is to certify that ${name}${user.ieeeMemberNumber ? ` (IEEE member number ${user.ieeeMemberNumber})` : ""} has served as a volunteer of the ${branch.name}${
        record.joinedAt ? ` since ${formatDate(record.joinedAt, "MMMM yyyy")}` : ""
      }. During this time ${user.firstName} contributed to ${pluralize(covered.length, "event")}${hours ? `, with ${pluralize(hours, "verified volunteer hour")}` : ""}, as set out below.`;
  wrap(intro).forEach((text, i) => lines.push({ text, gapBefore: i === 0 ? 10 : 0 }));

  if (!one && record.standing.length) {
    lines.push({ text: "Positions held", size: 11.5, bold: true, gapBefore: 18 });
    for (const seat of record.standing) wrap(`${seat.title}, ${seat.where}`).forEach((text) => lines.push({ text }));
  }

  if (one) {
    if (one.feedback?.status === "verified" && one.feedback.excomComment) {
      lines.push({ text: "From the committee", size: 11.5, bold: true, gapBefore: 18 });
      wrap(`"${one.feedback.excomComment}"`, 84).forEach((text, i) => lines.push({ text, gapBefore: i === 0 ? 4 : 0 }));
    }
  } else {
    lines.push({ text: "Events", size: 11.5, bold: true, gapBefore: 18 });
    if (!covered.length) lines.push({ text: "No completed events were selected for this letter." });
    covered.forEach((e, i) => {
      lines.push({ text: `${i + 1}. ${e.event.title}`, bold: true, gapBefore: i === 0 ? 2 : 8 });
      const facts = [e.event.startsAt ? formatDate(e.event.startsAt, "d MMMM yyyy") : null, e.chapterNames.length ? e.chapterNames.join(" and ") : branch.name].filter(Boolean).join("  |  ");
      wrap(facts).forEach((text) => lines.push({ text }));
      wrap(`Role: ${e.role}${e.teams.length ? ` (${e.teams.join(", ")})` : ""}${e.feedback?.status === "verified" ? `  |  Verified hours: ${e.feedback.hours}` : ""}`).forEach((text) => lines.push({ text }));
      if (e.feedback?.status === "verified" && e.feedback.excomComment) wrap(`"${e.feedback.excomComment}"`, 84).forEach((text) => lines.push({ text }));
    });
  }

  wrap(`We thank ${user.firstName} for this service and are glad to recommend ${name} on the strength of it.`).forEach((text, i) => lines.push({ text, gapBefore: i === 0 ? 18 : 0 }));
  lines.push({ text: "Yours sincerely,", gapBefore: 18 });
  lines.push({ text: signer ? fullName(signer) : "Executive Committee", bold: true, gapBefore: 30 });
  lines.push({ text: branch.name });

  const safe = ascii(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const eventBit = one
    ? ascii(one.event.title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    : String(request.year);
  return { filename: `appreciation-letter-${safe || "volunteer"}-${eventBit || request.year}.pdf`, bytes: buildPdf(lines, `Issued by the ${ascii(branch.name)} through Pilott`) };
}
