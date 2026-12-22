/** "SIGHT (Special Interest Group …)" and "SIGHT" are the same thing, and some names have commas of their own. */
const plain = (s: string) =>
  s
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*,\s*/g, ",")
    .trim()
    .toLowerCase();

/** Whether a roster row's list of societies ("Computer Society, Women in Engineering") has this one in it. */
export function hasSociety(societies: string | null | undefined, name: string) {
  return !!societies && `,${plain(societies)},`.includes(`,${plain(name)},`);
}
