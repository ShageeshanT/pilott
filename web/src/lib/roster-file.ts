import { decodeText, looksBinary, parseCsv, toCsv } from "./csv";
import { readXlsx } from "./xlsx";

export type RosterFile = { text: string; headers: string[]; rows: Record<string, string>[]; errors: string[] };

/** Reads an uploaded member list, .xlsx or .csv, or says in plain words why it can't. The text is what gets kept. */
export function readRosterFile(bytes: Uint8Array): RosterFile | { problem: string; field: string } {
  // What is inside decides, not the name: an .xlsx is a zip, and a zip starts with "PK".
  const isXlsx = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4;
  let file: RosterFile;
  if (isXlsx) {
    try {
      const { headers, rows } = readXlsx(bytes);
      file = { text: toCsv(headers, rows), headers, rows, errors: [] };
    } catch {
      return { problem: "This Excel file can't be opened. It may be damaged. Open it in Excel, save a new copy as .xlsx, and upload that.", field: "Can't be opened" };
    }
  } else {
    const text = decodeText(bytes);
    if (looksBinary(text)) return { problem: "This file is not a CSV or an Excel .xlsx file. Open it in Excel, save it as .xlsx, and upload that.", field: "Not a CSV or Excel file" };
    file = { text, ...parseCsv(text) };
  }
  if (!file.headers.length || !file.rows.length) return { problem: "The file has no rows. Check that the first line contains column headers.", field: "No rows" };
  return file;
}
