// Username rules, shared by the sign-up form (live feedback) and the server (the real check).
// No database imports here so the browser bundle can use it.

export const HANDLE_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])?$/;

// Names that would read as official or collide with app words.
const RESERVED = new Set([
  "admin",
  "administrator",
  "api",
  "branch",
  "chair",
  "help",
  "ieee",
  "login",
  "me",
  "moderator",
  "null",
  "owner",
  "pilott",
  "profile",
  "root",
  "security",
  "settings",
  "signup",
  "sliit",
  "staff",
  "support",
  "system",
  "undefined",
  "verify-email",
  "welcome",
]);

/** Free text to a handle-shaped string: "Nethmi Perera" → "nethmi-perera". */
export function normalizeHandle(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

/** Cleans what someone is typing into the username box without fighting them (keeps a trailing dash). */
export function tidyHandleInput(input: string) {
  return input
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[\s_.]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 30);
}

/** Why a handle can't be used as typed, or null when its format is fine. */
export function handleProblem(handle: string): string | null {
  if (handle.length < 3) return "At least 3 characters";
  if (handle.length > 30) return "At most 30 characters";
  if (!/^[a-z0-9-]+$/.test(handle)) return "Letters, numbers and dashes only";
  if (!HANDLE_RE.test(handle)) return "Start and end with a letter or number";
  if (RESERVED.has(handle)) return "That one is reserved";
  return null;
}
