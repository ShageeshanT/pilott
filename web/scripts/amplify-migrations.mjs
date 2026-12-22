/**
 * AWS Amplify applies the files in migrations/ on every deploy, in name order, and wants names that
 * start with 14 digits. This copies Drizzle's own files there, named by the time each was made. Run
 * it after `npm run db:generate` and commit the result. A file that was already deployed must never
 * change, so a difference stops the script instead of overwriting.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { entries } = JSON.parse(fs.readFileSync(path.join(root, "drizzle/meta/_journal.json"), "utf8"));
const out = path.join(root, "migrations");
fs.mkdirSync(out, { recursive: true });

let last = "";
for (const { tag, when } of entries) {
  const stamp = new Date(when).toISOString().replace(/\D/g, "").slice(0, 14);
  if (stamp <= last) throw new Error(`${tag} is not newer than the file before it (${stamp} after ${last}).`);
  last = stamp;
  const target = path.join(out, `${stamp}_${tag.replace(/^\d+_/, "")}.sql`);
  const text = fs.readFileSync(path.join(root, "drizzle", `${tag}.sql`), "utf8").replace(/\r\n/g, "\n").trimEnd() + "\n";
  if (!fs.existsSync(target)) {
    fs.writeFileSync(target, text);
    console.log(`added ${path.basename(target)}`);
  } else if (fs.readFileSync(target, "utf8") !== text) {
    throw new Error(`${path.basename(target)} differs from drizzle/${tag}.sql. Add a new migration instead of changing an old one.`);
  }
}
console.log(`${entries.length} migrations ready for Amplify`);
