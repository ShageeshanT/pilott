import fs from "node:fs";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const MIGRATIONS = path.join(process.cwd(), "drizzle");

/**
 * Vercel runs the app as many short-lived function instances. There the migrations and the
 * first-boot setup run once in the build (scripts/setup-db.ts) instead of in every instance.
 */
const SETUP_IN_BUILD = !!process.env.VERCEL || onAmplify();

/**
 * AWS Amplify names its database in these variables and there is no DATABASE_URL. The deployment
 * applies the files in migrations/ (made by scripts/amplify-migrations.mjs), so the app must not
 * run Drizzle's own migrator there. `aws amplifygen3 local run` names a backend on this computer
 * instead, and the connector finds its database from that address.
 */
export function onAmplify() {
  if (process.env.AMPLIFY_DATABASE_HOST?.trim()) return true;
  return !process.env.DATABASE_URL?.trim() && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(process.env.AMPLIFY_BACKEND_URL?.trim() ?? "");
}

declare global {
  var __pilottDb: Promise<Db> | undefined;
  var __pilottMigrations: string | undefined;
}

function usesPostgres() {
  return onAmplify() || /^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL?.trim() ?? "");
}

/** Changes whenever a migration is added: the journal lists them all. */
function migrationStamp() {
  try {
    return String(fs.statSync(path.join(MIGRATIONS, "meta", "_journal.json")).mtimeMs);
  } catch {
    return "";
  }
}

/** Runs any migrations the open connection has not seen yet. */
async function migrateOpen(db: Db) {
  const { migrate } = usesPostgres() ? await import("drizzle-orm/postgres-js/migrator") : await import("drizzle-orm/pglite/migrator");
  await (migrate as (db: Db, config: { migrationsFolder: string }) => Promise<void>)(db, { migrationsFolder: MIGRATIONS });
}

async function connectAmplify(): Promise<Db> {
  const { createDatabaseConnector } = await import("@aws-amplifygen3/db-js");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const postgres = (await import("postgres")).default;
  // The password is a token that lasts an hour; the connector hands the driver a fresh one per connection.
  const options = await createDatabaseConnector().postgresJsOptions();
  const client = postgres({ ...options, max: 3, idle_timeout: 20, prepare: false, onnotice: () => {} });
  return drizzle(client, { schema }) as unknown as Db;
}

async function connect(setup: boolean): Promise<Db> {
  if (onAmplify()) return connectAmplify();
  const url = process.env.DATABASE_URL?.trim();
  if (url && /^postgres(ql)?:\/\//i.test(url)) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const postgres = (await import("postgres")).default;
    const client = postgres(url, {
      // Every function instance holds its own pool, so keep it small there and drop idle connections.
      ...(SETUP_IN_BUILD ? { max: 3, idle_timeout: 20 } : { max: 10 }),
      // Works through a transaction pooler (Neon, Supabase) as well as a direct connection.
      prepare: false,
      // onnotice: skip the "already exists, skipping" notices the migrator raises on every boot.
      onnotice: () => {},
    });
    const db = drizzle(client, { schema });
    if (setup) await migrate(db, { migrationsFolder: MIGRATIONS });
    return db as unknown as Db;
  }

  // A Railway container's disk is wiped on every deploy, so an embedded database there would
  // silently lose everything. Only allow it when it points at a mounted volume.
  if (process.env.RAILWAY_PROJECT_ID && !process.env.PGLITE_DATA_DIR) {
    throw new Error("[pilott] DATABASE_URL is not set. On Railway, add a Postgres service and set DATABASE_URL=${{Postgres.DATABASE_URL}}.");
  }
  // A Vercel function has no disk of its own at all.
  if (process.env.VERCEL) {
    throw new Error("[pilott] DATABASE_URL is not set. On Vercel, add a Postgres database (Neon from the Storage tab, or Supabase) and set DATABASE_URL.");
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dataDir = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.PGLITE_DATA_DIR ?? ".data/pglite");
  // PGlite only creates the last path segment itself.
  fs.mkdirSync(dataDir, { recursive: true });
  // Windows fsyncs every commit. relaxedDurability keeps the last moments of a crash at risk
  // and makes each query return immediately instead of waiting on disk.
  const client = new PGlite({ dataDir, relaxedDurability: true });
  const db = drizzle(client, { schema });
  if (setup) await migrate(db, { migrationsFolder: MIGRATIONS });
  return db as unknown as Db;
}

async function open(setup: boolean): Promise<Db> {
  const db = await connect(setup);
  if (setup) {
    const { bootstrap } = await import("./bootstrap");
    await bootstrap(db);
  }
  return db;
}

/** Lazily connects once per process; also migrates and bootstraps, unless the build already did. */
export function getDb(): Promise<Db> {
  if (!globalThis.__pilottDb) {
    globalThis.__pilottMigrations = migrationStamp();
    globalThis.__pilottDb = open(!SETUP_IN_BUILD).catch((err) => {
      globalThis.__pilottDb = undefined;
      throw err;
    });
  } else if (process.env.NODE_ENV === "development") {
    // Hot reload keeps the connection across code changes, so a migration added while `next dev`
    // is running would never be applied and every query on a new table would fail until someone
    // restarted the server. Apply it on the next query instead.
    const stamp = migrationStamp();
    if (globalThis.__pilottMigrations !== stamp) {
      globalThis.__pilottMigrations = stamp;
      globalThis.__pilottDb = globalThis.__pilottDb.then(async (db) => {
        try {
          await migrateOpen(db);
        } catch (err) {
          console.error("[pilott] could not apply new migrations to the running database; restart the dev server", err);
        }
        return db;
      });
    }
  }
  return globalThis.__pilottDb;
}

/** Connects, migrates and bootstraps right now. For scripts/setup-db.ts (the Vercel build step). */
export function setupDb(): Promise<Db> {
  return open(true);
}

export { schema };
