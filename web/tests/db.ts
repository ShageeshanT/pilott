import path from "node:path";
import type { Db } from "../src/db/client";
import { bootstrapLike } from "./people";
import * as schema from "../src/db/schema";

const migrationsFolder = path.join(import.meta.dirname, "../drizzle");

/**
 * An empty database with every migration applied. In memory, unless TEST_POSTGRES names a server (never
 * the live one): then a database of its own is made there and dropped again.
 */
export async function freshDb(): Promise<{ db: Db; real: boolean; close: () => Promise<void> }> {
  const server = process.env.TEST_POSTGRES;
  if (server) {
    const postgres = (await import("postgres")).default;
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const name = `pilott_test_${process.pid}_${Math.random().toString(36).slice(2, 8)}`;
    const admin = postgres(server, { max: 1, onnotice: () => {} });
    await admin.unsafe(`create database ${name}`);
    const url = new URL(server);
    url.pathname = `/${name}`;
    const client = postgres(url.toString(), { max: 8, prepare: false, onnotice: () => {} });
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder });
    await bootstrapLike(db as unknown as Db);
    return {
      db: db as unknown as Db,
      real: true,
      close: async () => {
        await client.end();
        await admin.unsafe(`drop database ${name}`);
        await admin.end();
      },
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  await bootstrapLike(db as unknown as Db);
  return { db: db as unknown as Db, real: false, close: () => client.close() };
}
