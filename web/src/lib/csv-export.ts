import Papa from "papaparse";
import { dayKey } from "./time";

export type Cell = string | number | boolean | null | undefined;

/**
 * Rows as a CSV download. `escapeFormulae` matters: a name typed as "=HYPERLINK(…)" would otherwise
 * run as a formula when the treasurer opens the file. Papa's own pattern misses such a text when it
 * has a line break in it, so ours only looks at the first character. The mark at the start tells
 * Excel it is UTF-8.
 */
export function csvResponse(name: string, headers: string[], rows: Cell[][]) {
  const text = Papa.unparse({ fields: headers, data: rows.map((r) => r.map((c) => c ?? "")) }, { escapeFormulae: /^[=+\-@\t\r\n]/, newline: "\r\n" });
  const safe = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "export";
  return new Response(`\uFEFF${text}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safe}-${dayKey()}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
