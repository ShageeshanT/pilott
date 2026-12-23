import { fullName } from "./utils";

/** The chairs of an event who are only known by name. They have no account, or nobody linked it yet. */

const words = (name: string) => name.normalize("NFKC").toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean);

/** "Nimal" fits "Nimal Perera", and so does "perera nimal". */
export function fitsName(short: string, full: string) {
  const all = words(full);
  const mine = words(short);
  return mine.length > 0 && mine.every((w) => all.includes(w));
}

/** What someone typed: "Nimal, Kasun Silva and Dilini" is three names. */
export function readChairNames(text: string) {
  return [...new Set(text.split(/,|&|\sand\s/i).map((n) => n.replace(/\s+/g, " ").trim()).filter(Boolean))];
}

/** The names to show. The appointed Chair has an account and is shown by that, so their own name is left out. */
export function chairsByName(names: string[], lead: { firstName: string | null; lastName: string | null } | null) {
  return lead ? names.filter((n) => !fitsName(n, fullName(lead)) && !fitsName(fullName(lead), n)) : names;
}
