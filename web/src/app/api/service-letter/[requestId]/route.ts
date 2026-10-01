import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { serviceLetterRequests } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canManageBranch } from "@/lib/permissions";
import { buildServiceLetterPdf } from "@/lib/service-letter-pdf";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The service letter as a PDF. The SB ExCom can open it at any stage to check it; the volunteer
 * only once the request is ready or delivered.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/service-letter/[requestId]">) {
  const { requestId } = await ctx.params;
  const me = await getCurrentUser();
  if (!me) return new Response("Sign in first", { status: 401 });
  if (!UUID.test(requestId)) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const [row] = await db.select().from(serviceLetterRequests).where(eq(serviceLetterRequests.id, requestId)).limit(1);
  if (!row) return new Response("Not found", { status: 404 });
  const released = row.status === "ready" || row.status === "delivered";
  if (!canManageBranch(me, row.branchId) && !(row.userId === me.id && released)) return new Response("Not found", { status: 404 });

  const letter = await buildServiceLetterPdf(row.id);
  if (!letter) return new Response("Not found", { status: 404 });
  return new Response(letter.bytes as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${letter.filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
