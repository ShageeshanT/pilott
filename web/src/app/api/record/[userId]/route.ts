import { getBranchBySlug } from "@/data/branches";
import { getUserById } from "@/data/people";
import { getDb } from "@/db/client";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { inBranch } from "@/lib/membership";
import { pdfResponse } from "@/lib/pdf";
import { canManageBranch } from "@/lib/permissions";
import { buildRecordPdf } from "@/lib/record-pdf";

/** Someone's volunteering record in one branch as a PDF: /api/record/<user id>?branch=<slug>. For themself and the SB ExCom. */
export async function GET(request: Request, ctx: RouteContext<"/api/record/[userId]">) {
  const { userId } = await ctx.params;
  const me = await getCurrentUser();
  if (!me) return new Response("Sign in first", { status: 401 });
  const slug = new URL(request.url).searchParams.get("branch");
  const branch = slug && isUuid(userId) ? await getBranchBySlug(slug) : null;
  if (!branch || (userId !== me.id && !canManageBranch(me, branch.id))) return new Response("Not found", { status: 404 });
  const [user, member] = await Promise.all([getUserById(userId), inBranch(await getDb(), userId, branch.id)]);
  // The branch's own account is not a person and has no record.
  if (!user || user.isOwner || !member) return new Response("Not found", { status: 404 });
  return pdfResponse(await buildRecordPdf(user, branch));
}
