import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";

export const dynamic = "force-dynamic";

/**
 * Health check for the host (Railway calls it before switching traffic to a new deploy). The first
 * call also connects, runs the migrations and the first-boot setup, so a broken database or
 * missing setting fails the deploy instead of the first visitor's request.
 */
export async function GET() {
  const db = await getDb();
  await db.execute(sql`select 1`);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
