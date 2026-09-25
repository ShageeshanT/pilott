import type { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { handleAvailable, handleProblem, nextFreeHandle } from "@/lib/handle";

/**
 * Live username check for the sign-up form: GET /api/handle?u=kavindu-perera
 * → { available, message, suggestion? }. The sign-up action checks again before creating anything.
 */
export async function GET(request: NextRequest) {
  const handle = (request.nextUrl.searchParams.get("u") ?? "").trim().replace(/^@+/, "").toLowerCase();
  const headers = { "Cache-Control": "no-store" };
  const problem = handleProblem(handle);
  if (problem) return Response.json({ available: false, message: problem }, { headers });

  const db = await getDb();
  if (await handleAvailable(db, handle)) return Response.json({ available: true, message: "Available" }, { headers });
  const suggestion = await nextFreeHandle(db, handle);
  return Response.json({ available: false, message: "Taken", suggestion: suggestion !== handle ? suggestion : undefined }, { headers });
}
