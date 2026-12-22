const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An id no row has. */
export const NO_ID = "00000000-0000-0000-0000-000000000000";

export function isUuid(v: unknown): boolean {
  return typeof v === "string" && UUID.test(v);
}

/**
 * An id that came from a link or a form. Postgres refuses to even compare a uuid column with "abc",
 * which would crash the page; a malformed id becomes one that matches nothing, so the lookup simply
 * finds no row and the page says "not found".
 */
export function safeId(v: unknown): string {
  return isUuid(v) ? (v as string) : NO_ID;
}
