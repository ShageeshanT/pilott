import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { awards } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { buildAwardPdf } from "@/lib/award-pdf";
import { isUuid } from "@/lib/ids";
import { pdfResponse } from "@/lib/pdf";
import { canManageBranch } from "@/lib/permissions";

/** An award as a certificate, for the person who got it and for the SB ExCom. */
export async function GET(_request: Request, ctx: RouteContext<"/api/award/[awardId]">) {
  const { awardId } = await ctx.params;
  const me = await getCurrentUser();
  if (!me) return new Response("Sign in first", { status: 401 });
  if (!isUuid(awardId)) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const [award] = await db.select({ userId: awards.userId, branchId: awards.branchId }).from(awards).where(eq(awards.id, awardId)).limit(1);
  if (!award || (award.userId !== me.id && !canManageBranch(me, award.branchId))) return new Response("Not found", { status: 404 });
  const file = await buildAwardPdf(awardId);
  return file ? pdfResponse(file) : new Response("Not found", { status: 404 });
}
