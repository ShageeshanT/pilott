import { BRANCH_LOGO_PDF } from "./branch-logo";

/**
 * A small PDF writer for letters, certificates and the volunteering CV, so none of them needs a PDF
 * dependency. Pages are Helvetica text, lines and boxes. The standard PDF fonts cover the letters of
 * Western Europe ("Zoë" stays "Zoë"); others lose their accent ("Šime" → "Sime") or become a gap.
 */

const A4 = { width: 595, height: 842 };
const MARGIN_X = 62;
const START_Y = 780;
const LINE_HEIGHT = 15;
const FOOTER_Y = 46;
const BODY_SIZE = 10.5;
const BODY_WIDTH = A4.width - MARGIN_X * 2;

const LOGO_RATIO = BRANCH_LOGO_PDF.height / BRANCH_LOGO_PDF.width;
/** The logo at the head of a letter, in points: its width, and how far it and the first line sit below the top line. */
const LETTERHEAD = { width: 210, rise: 4, drop: 38 };

export type Line = { text: string; size?: number; bold?: boolean; gapBefore?: number };
export type PdfPage = { width: number; height: number; content: string };

/** Plain letters only. For file names. */
function ascii(text: string) {
  return tidy(fold(text));
}

/** The text in the letters the PDF fonts can draw. */
export function drawable(text: string) {
  return tidy(text.normalize("NFC").replace(/[^\x20-\x7E\xA1-\xAC\xAE-\xFF]+/g, fold));
}

function tidy(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function fold(text: string) {
  return text
    .normalize("NFKD")
    // Accents are dropped, not turned into gaps: "Renée" is "Renee", never "Rene e".
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E]/g, " ");
}

function escapeText(text: string) {
  return drawable(text).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/** "Appreciation letter", "Zoë Perera" → "appreciation-letter-zoe-perera" */
export function pdfName(...parts: (string | number | null | undefined)[]) {
  return (
    parts
      .map((p) =>
        ascii(String(p ?? ""))
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, ""),
      )
      .filter(Boolean)
      .join("-")
      .slice(0, 120) || "pilott"
  );
}

// Glyph widths of Helvetica and Helvetica-Bold for the characters 32 to 126, in thousandths of the size.
const REGULAR = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

// The few letters beyond those that are not a plain letter with an accent: [regular, bold].
const OTHERS: Record<string, [number, number]> = { Æ: [1000, 1000], æ: [889, 889], Ø: [778, 778], ø: [611, 611], ß: [611, 611], Þ: [667, 667], þ: [556, 611], Ð: [722, 722], ð: [556, 611], "·": [278, 278], "×": [584, 584], "°": [400, 400] };

export function textWidth(text: string, size: number, bold = false) {
  const widths = bold ? BOLD : REGULAR;
  let total = 0;
  for (const ch of drawable(text)) total += widths[ch.charCodeAt(0) - 32] ?? OTHERS[ch]?.[bold ? 1 : 0] ?? widths[ch.normalize("NFD").charCodeAt(0) - 32] ?? 556;
  return (total * size) / 1000;
}

/** Breaks text into lines that really fit the width. A word longer than a whole line is cut. */
export function wrap(text: string, opts: { size?: number; bold?: boolean; width?: number } = {}): string[] {
  const { size = BODY_SIZE, bold = false, width = BODY_WIDTH } = opts;
  const out: string[] = [];
  let current = "";
  for (let word of drawable(text).split(" ").filter(Boolean)) {
    const next = current ? `${current} ${word}` : word;
    if (textWidth(next, size, bold) <= width) {
      current = next;
      continue;
    }
    if (current) out.push(current);
    while (textWidth(word, size, bold) > width) {
      let cut = word.length - 1;
      while (cut > 1 && textWidth(word.slice(0, cut), size, bold) > width) cut--;
      out.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    current = word;
  }
  if (current) out.push(current);
  return out.length ? out : [""];
}

/** Text placed on a page. `x` is the left edge, or the middle when `center` is set. */
export function drawText(text: string, x: number, y: number, opts: { size?: number; bold?: boolean; gray?: number; center?: boolean } = {}) {
  const { size = BODY_SIZE, bold = false, gray = 0, center = false } = opts;
  const left = center ? x - textWidth(text, size, bold) / 2 : x;
  return `BT /${bold ? "F2" : "F1"} ${size} Tf ${gray} g ${left.toFixed(2)} ${y.toFixed(2)} Td (${escapeText(text)}) Tj ET`;
}

export function drawLine(x1: number, y1: number, x2: number, y2: number, opts: { gray?: number; width?: number } = {}) {
  return `${opts.gray ?? 0.6} G ${opts.width ?? 0.8} w ${x1} ${y1} m ${x2} ${y2} l S`;
}

/** An outlined box. `rgb` parts run from 0 to 1. */
export function drawBox(x: number, y: number, w: number, h: number, rgb: [number, number, number], lineWidth = 1) {
  return `${rgb.join(" ")} RG ${lineWidth} w ${x} ${y} ${w} ${h} re S`;
}

/** The branch logo, from its left edge and bottom. */
export function drawLogo(x: number, y: number, width: number) {
  return `q ${width} 0 0 ${(width * LOGO_RATIO).toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Logo Do Q`;
}

/** The finished file for a set of pages. */
export function buildPages(pages: PdfPage[], title: string): Uint8Array {
  const fontRegular = 3 + pages.length * 2;
  const withLogo = pages.some((page) => page.content.includes("/Logo Do"));
  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  ];
  pages.forEach((page, i) => {
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.width} ${page.height}] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontRegular + 1} 0 R >>${withLogo ? ` /XObject << /Logo ${fontRegular + 2} 0 R >>` : ""} >> /Contents ${4 + i * 2} 0 R >>`,
    );
    objects.push(`<< /Length ${Buffer.byteLength(page.content, "latin1")} >>\nstream\n${page.content}\nendstream`);
  });
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  if (withLogo) {
    const { width, height, palette, data } = BRANCH_LOGO_PDF;
    const pixels = Buffer.from(data, "base64").toString("latin1");
    objects.push(
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace [/Indexed /DeviceRGB ${palette.length / 6 - 1} <${palette}>] /BitsPerComponent 8 /Filter /FlateDecode /Length ${pixels.length} >>\nstream\n${pixels}\nendstream`,
    );
  }
  objects.push(`<< /Title (${escapeText(title)}) /Creator (Pilott) >>`);

  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, i) => {
    offsets.push(Buffer.byteLength(body, "latin1"));
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(body, "latin1");
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Uint8Array(Buffer.from(body, "latin1"));
}

/**
 * An A4 document of left-aligned lines, on as many pages as it takes, with a footer on each. With
 * `logo`, the branch logo heads the first page.
 */
export function buildDocument(lines: Line[], footer: string, title: string, logo = false): Uint8Array {
  const pages: string[][] = [logo ? [drawLogo(MARGIN_X, START_Y - LETTERHEAD.rise, LETTERHEAD.width)] : []];
  let y = logo ? START_Y - LETTERHEAD.drop : START_Y;
  for (const line of lines) {
    y -= line.gapBefore ?? 0;
    if (y < FOOTER_Y + 30) {
      pages.push([]);
      y = START_Y;
    }
    pages[pages.length - 1].push(drawText(line.text, MARGIN_X, y, { size: line.size, bold: line.bold }));
    y -= LINE_HEIGHT;
  }
  return buildPages(
    pages.map((content, i) => ({
      ...A4,
      content: [
        ...content,
        drawLine(MARGIN_X, FOOTER_Y + 14, A4.width - MARGIN_X, FOOTER_Y + 14),
        drawText(`${footer}  -  Page ${i + 1} of ${pages.length}`, MARGIN_X, FOOTER_Y, { size: 8, gray: 0.4 }),
      ].join("\n"),
    })),
    title,
  );
}

export function pdfResponse(file: { filename: string; bytes: Uint8Array }) {
  return new Response(file.bytes as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${file.filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
