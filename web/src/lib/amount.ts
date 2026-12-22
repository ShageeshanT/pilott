/**
 * An amount the way people type it: "25,400.50", "1,25,400", "LKR 25 400" or "Rs. 25400/-". Only commas
 * that group digits go. In "2500,50" the comma is a decimal point to whoever typed it, so it stays, and
 * the form asks again instead of saving a hundred times too much.
 */
export function readAmount(text: string) {
  return text
    .replace(/^\s*(lkr|rs\.?)\s*/i, "")
    .replace(/\/[-=]\s*$/, "")
    .replace(/\s/g, "")
    .replace(/,(?=(\d{2},)*\d{3}(?!\d))/g, "");
}
