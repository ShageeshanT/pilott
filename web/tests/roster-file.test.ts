/** Reading an uploaded roster, however it was saved. Run with `npm test`. Every person here is made up. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { autoMap, decodeText, looksBinary, parseCsv, readRow } from "../src/lib/csv";

const sample = fs.readFileSync(path.join(import.meta.dirname, "../samples/ieee-members-sample.csv"), "utf8");
// IEEE's export: tabs, a space after every heading, and names that are not plain ASCII.
const { headers, rows } = parseCsv(sample);
rows[0]["First Name"] = "Zoë’s";
const tabbed = [headers.map((h) => `${h} `).join("\t"), ...rows.map((r) => headers.map((h) => r[h]).join("\t"))].join("\r\n");

const utf16 = (text: string, big = false) => {
  const bytes = Buffer.from(text, "utf16le");
  return new Uint8Array(big ? bytes.swap16() : bytes);
};
const join = (...parts: (number[] | Uint8Array)[]) => new Uint8Array(Buffer.concat(parts.map((p) => Buffer.from(p))));
const cp1252 = (text: string) => new Uint8Array(Buffer.from(text.replace(/’/g, "\u0092"), "latin1"));

const saved: Record<string, Uint8Array> = {
  "UTF-16 LE with its mark (the IEEE export)": join([0xff, 0xfe], utf16(tabbed)),
  "UTF-16 BE with its mark": join([0xfe, 0xff], utf16(tabbed, true)),
  "UTF-16 LE without a mark": utf16(tabbed),
  "UTF-16 BE without a mark": utf16(tabbed, true),
  "UTF-8": new Uint8Array(Buffer.from(tabbed)),
  "UTF-8 with its mark": join([0xef, 0xbb, 0xbf], new Uint8Array(Buffer.from(tabbed))),
  "Windows-1252": cp1252(tabbed),
};

for (const [name, bytes] of Object.entries(saved)) {
  test(name, () => {
    const text = decodeText(bytes);
    assert.ok(!text.includes("\0"));
    assert.ok(!looksBinary(text));
    const file = parseCsv(text);
    assert.deepEqual(file.headers, headers);
    assert.equal(file.rows.length, 12);
    assert.deepEqual(file.errors, []);
    const first = readRow(file.rows[0], autoMap(file.headers));
    assert.equal(first.memberNumber, "90000001");
    assert.equal(first.firstName, "Zoë’s");
    assert.equal(first.email, "nethmi.perera@example.lk");
    assert.equal(first.status, "active");
    assert.equal(first.paidThrough, "2026");
  });
}

test("a stray NUL is dropped, because the database refuses it", () => {
  assert.equal(decodeText(new Uint8Array(Buffer.from("Member Number,Name\r\n1,A\0B"))), "Member Number,Name\r\n1,AB");
});

test("an empty file, and one that is cut off halfway through a letter", () => {
  assert.equal(decodeText(new Uint8Array()), "");
  assert.equal(decodeText(new Uint8Array([0xff, 0xfe])), "");
  assert.ok(decodeText(join([0xff, 0xfe], utf16("Name"), [0x41])).startsWith("Name"));
  assert.equal(parseCsv("").rows.length, 0);
});

test("a picture is not text", () => {
  assert.ok(looksBinary(decodeText(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]))));
});
