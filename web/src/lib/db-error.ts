/** The database's own code for what went wrong. Drizzle puts the driver's error inside its own. */
export function sqlState(err: unknown) {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.cause?.code ?? e?.code ?? null;
}

/**
 * What to write in the server log. A failed query's own message repeats every value it was given, so
 * people's details would end up in the log; for those only the code is kept.
 */
export function logLine(err: unknown) {
  return sqlState(err) ?? (err instanceof Error && !("query" in err) ? err.message : "the query failed");
}
