import { unzipSync, strFromU8 } from "fflate";

/**
 * Minimal .xlsx reader: first worksheet → array of string cells per row.
 * Enough for SAMIEEE / vTools "Detailed View" exports (text and numbers, shared strings, inline strings).
 */
export function readXlsx(buffer: ArrayBuffer | Uint8Array): { headers: string[]; rows: Record<string, string>[] } {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const files = unzipSync(bytes);
  const sheetPath = firstSheetPath(files);
  if (!sheetPath) throw new Error("No worksheet found in the workbook.");
  const shared = parseSharedStrings(files["xl/sharedStrings.xml"] ? strFromU8(files["xl/sharedStrings.xml"]) : "");
  const grid = parseSheet(strFromU8(files[sheetPath]), shared);
  if (!grid.length) return { headers: [], rows: [] };

  const headerRow = grid[0];
  const headers = headerRow.map((h) => h.trim());
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < grid.length; i++) {
    const line = grid[i];
    if (!line.some((v) => v.trim().length)) continue;
    const row: Record<string, string> = {};
    headers.forEach((h, c) => {
      if (!h) return;
      row[h] = (line[c] ?? "").trim();
    });
    rows.push(row);
  }
  return { headers: headers.filter((h) => h.length > 0), rows };
}

function firstSheetPath(files: Record<string, Uint8Array>) {
  // Prefer the order declared in the workbook; fall back to the lowest sheet number.
  const wb = files["xl/workbook.xml"] ? strFromU8(files["xl/workbook.xml"]) : "";
  const rels = files["xl/_rels/workbook.xml.rels"] ? strFromU8(files["xl/_rels/workbook.xml.rels"]) : "";
  const firstSheet = wb.match(/<sheet\b[^>]*\br:id="([^"]+)"/);
  if (firstSheet && rels) {
    const rid = firstSheet[1];
    const rel = new RegExp(`<Relationship\\b[^>]*\\bId="${rid}"[^>]*\\bTarget="([^"]+)"`).exec(rels) ?? new RegExp(`<Relationship\\b[^>]*\\bTarget="([^"]+)"[^>]*\\bId="${rid}"`).exec(rels);
    if (rel) {
      const target = rel[1].replace(/^\/?xl\//, "").replace(/^\//, "");
      const path = target.startsWith("worksheets/") ? `xl/${target}` : `xl/${target}`;
      if (files[path]) return path;
    }
  }
  const candidates = Object.keys(files)
    .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k))
    .sort((a, b) => Number(a.match(/(\d+)/)?.[1]) - Number(b.match(/(\d+)/)?.[1]));
  return candidates[0] ?? null;
}

function decodeXml(s: string) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}

function textOf(xml: string) {
  // Concatenate every <t> run inside a shared string / inline string.
  let out = "";
  const re = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) out += m[1];
  return decodeXml(out);
}

function parseSharedStrings(xml: string): string[] {
  const list: string[] = [];
  if (!xml) return list;
  const re = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) list.push(textOf(m[1]));
  return list;
}

function colIndex(ref: string) {
  const letters = ref.replace(/\d+/g, "");
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function parseSheet(xml: string, shared: string[]): string[][] {
  const rows: string[][] = [];
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  let rm: RegExpExecArray | null;
  while ((rm = rowRe.exec(xml))) {
    const line: string[] = [];
    let cm: RegExpExecArray | null;
    cellRe.lastIndex = 0;
    while ((cm = cellRe.exec(rm[1]))) {
      const attrs = cm[1];
      const inner = cm[2] ?? "";
      const ref = attrs.match(/\br="([A-Z]+\d+)"/)?.[1];
      const type = attrs.match(/\bt="(\w+)"/)?.[1];
      const idx = ref ? colIndex(ref) : line.length;
      let value = "";
      if (type === "s") {
        const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        value = v !== undefined ? (shared[Number(v)] ?? "") : "";
      } else if (type === "inlineStr") {
        value = textOf(inner);
      } else if (type === "b") {
        value = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] === "1" ? "TRUE" : "FALSE";
      } else {
        const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        value = v !== undefined ? decodeXml(v) : "";
      }
      while (line.length < idx) line.push("");
      line[idx] = value;
    }
    rows.push(line);
  }
  return rows;
}
