import fs from "node:fs";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const MIGRATIONS = path.join(process.cwd(), "drizzle");

declare global {
  var __pilottDb: Promise<Db> | undefined;
}

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL?.trim();
  if (url && /^postgres(ql)?:\/\//i.test(url)) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const postgres = (await import("postgres")).default;
    const client = postgres(url, { max: 10, prepare: false });
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS });
    return db as unknown as Db;
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dataDir = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.PGLITE_DATA_DIR ?? ".data/pglite");
  // PGlite only creates the last path segment itself.
  fs.mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return db as unknown as Db;
}

/** Lazily connects, migrates and bootstraps once per process. */
export function getDb(): Promise<Db> {
  if (!globalThis.__pilottDb) {
    globalThis.__pilottDb = (async () => {
      const db = await connect();
      const { bootstrap } = await import("./bootstrap");
      await bootstrap(db);
      return db;
    })().catch((err) => {
      globalThis.__pilottDb = undefined;
      throw err;
    });
  }
  return globalThis.__pilottDb;
}

export { schema };
