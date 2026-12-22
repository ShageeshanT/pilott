import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { serviceLetterRequests } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { pdfResponse } from "@/lib/pdf";
import { canManageBranch } from "@/lib/permissions";
import { buildServiceLetterPdf } from "@/lib/service-letter-pdf";

/**
 * The service letter as a PDF. The SB ExCom can open it at any stage to check it; the volunteer
 * only once the request is ready or delivered, also when they sit on the ExCom: until then it would
 * carry their own signature.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/service-letter/[requestId]">) {
  const { requestId } = await ctx.params;
  const me = await getCurrentUser();
  if (!me) return new Response("Sign in first", { status: 401 });
  if (!isUuid(requestId)) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const [row] = await db.select().from(serviceLetterRequests).where(eq(serviceLetterRequests.id, requestId)).limit(1);
  if (!row) return new Response("Not found", { status: 404 });
  const released = row.status === "ready" || row.status === "delivered";
  if (row.userId === me.id ? !released : !canManageBranch(me, row.branchId)) return new Response("Not found", { status: 404 });

  const letter = await buildServiceLetterPdf(row.id, me.id);
  if (!letter) return new Response("Not found", { status: 404 });
  return pdfResponse(letter);
}
