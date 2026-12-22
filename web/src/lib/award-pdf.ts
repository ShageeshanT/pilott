import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { awards, studentBranches, users } from "@/db/schema";
import { hasBranchLogo } from "./chapter-logos";
import { awardPeriod } from "./constants";
import { buildPages, drawBox, drawLine, drawLogo, drawText, pdfName, textWidth, wrap } from "./pdf";
import { printable, printableWords, printedName } from "./pdf-text";
import { formatDate } from "./utils";

const WIDTH = 842;
const HEIGHT = 595;
const MIDDLE = WIDTH / 2;

/** The largest size, from `max` down to `min`, at which a line still fits the certificate. */
function fit(text: string, max: number, min: number, width: number) {
  let size = max;
  while (size > min && textWidth(text, size, true) > width) size -= 1;
  return size;
}

/** A name on one line as large as it fits, or on two when that would make it small. */
function drawName(name: string) {
  const size = fit(name, 36, 24, 660);
  if (textWidth(name, size, true) <= 660) return [drawText(name, MIDDLE, 338 + size / 2, { size, bold: true, center: true })];
  return wrap(name, { size: 21, bold: true, width: 660 })
    .slice(0, 2)
    .map((line, i) => drawText(line, MIDDLE, 372 - i * 25, { size: 21, bold: true, center: true }));
}

/** The citation in full, in smaller letters when it runs long. */
function drawCitation(caption: string) {
  const text = `"${caption}"`;
  let size = 12;
  while (size > 8.5 && wrap(text, { size, width: 560 }).length > 6) size -= 0.5;
  return wrap(text, { size, width: 560 }).map((line, i) => drawText(line, MIDDLE, 250 - i * (size + 5), { size, center: true }));
}

/** The certificate for one award: a landscape page with the name, what it is for, and the citation. */
export async function buildAwardPdf(awardId: string): Promise<{ filename: string; bytes: Uint8Array } | null> {
  const db = await getDb();
  const [row] = await db
    .select({ award: awards, user: users, branch: studentBranches })
    .from(awards)
    .innerJoin(users, eq(users.id, awards.userId))
    .innerJoin(studentBranches, eq(studentBranches.id, awards.branchId))
    .where(eq(awards.id, awardId))
    .limit(1);
  if (!row) return null;
  const { award, user, branch } = row;
  const { full: name } = await printedName(user);
  const period = awardPeriod(award.periodMonth, award.periodYear, branch.yearStartMonth);
  const branchName = printable(branch.name) ?? "IEEE Student Branch";
  const university = printable(branch.university);
  const logo = hasBranchLogo(branch.name);
  const title = printable(award.title) ?? "Award for Volunteering";
  const citation = printableWords(award.caption);

  const content = [
    drawBox(28, 28, WIDTH - 56, HEIGHT - 56, [0, 0.384, 0.608], 2.5),
    drawBox(36, 36, WIDTH - 72, HEIGHT - 72, [0.72, 0.8, 0.86], 0.8),
    ...(logo ? [drawLogo(MIDDLE - 120, 506, 240)] : []),
    drawText(branchName, MIDDLE, logo ? 486 : 508, { size: fit(branchName, logo ? 12 : 17, 9, 660), bold: true, center: true }),
    ...(university ? [drawText(university, MIDDLE, logo ? 471 : 488, { size: 10.5, gray: 0.35, center: true })] : []),
    drawText("CERTIFICATE OF RECOGNITION", MIDDLE, 436, { size: 13, gray: 0.35, center: true }),
    drawText("This certificate is presented to", MIDDLE, 406, { size: 12, center: true }),
    ...drawName(name),
    drawLine(MIDDLE - 150, 334, MIDDLE + 150, 334, { gray: 0.7 }),
    drawText(title, MIDDLE, 306, { size: fit(title, 20, 9, 660), bold: true, center: true }),
    drawText(period, MIDDLE, 286, { size: 12, gray: 0.35, center: true }),
    ...(citation ? drawCitation(citation) : []),
    drawLine(MIDDLE - 95, 104, MIDDLE + 95, 104, { gray: 0.5 }),
    drawText("Executive Committee", MIDDLE, 88, { size: 11, bold: true, center: true }),
    drawText(`Awarded on ${formatDate(award.createdAt, "d MMMM yyyy")}`, MIDDLE, 72, { size: 9.5, gray: 0.4, center: true }),
  ].join("\n");

  return {
    filename: `${pdfName("certificate", name, title, period)}.pdf`,
    bytes: buildPages([{ width: WIDTH, height: HEIGHT, content }], `${title}: ${name}`),
  };
}
