import { getBranchBySlug } from "@/data/branches";
import { activityKindLabel, activityRows } from "@/data/reports";
import { getCurrentUser } from "@/lib/auth";
import { csvResponse } from "@/lib/csv-export";
import { canManageBranch } from "@/lib/permissions";
import { formatDate, fullName } from "@/lib/utils";
import { yearFromParam } from "@/lib/year";

/** Who did what in the year, newest first: /api/export/<branch>/activity?year=2026. The SB ExCom only. */
export async function GET(request: Request, ctx: RouteContext<"/api/export/[slug]/activity">) {
  const { slug } = await ctx.params;
  const me = await getCurrentUser();
  if (!me) return new Response("Sign in first", { status: 401 });
  const branch = await getBranchBySlug(slug);
  if (!branch || !canManageBranch(me, branch.id)) return new Response("Not found", { status: 404 });
  const year = yearFromParam(new URL(request.url).searchParams.get("year") ?? undefined, branch.yearStartMonth);
  const rows = await activityRows(branch.id, year, { chapterIds: null });
  return csvResponse(
    `${branch.slug} activity ${year.label}`,
    ["When", "Who", "What", "Kind"],
    rows.map((r) => [formatDate(r.createdAt, "yyyy-MM-dd HH:mm"), r.actor ? fullName(r.actor) : null, r.summary, activityKindLabel(r.action)]),
  );
}
