import { getBranchBySlug } from "@/data/branches";
import { hoursRows, reportScope } from "@/data/reports";
import { getCurrentUser } from "@/lib/auth";
import { csvResponse } from "@/lib/csv-export";
import { formatDate, fullName } from "@/lib/utils";
import { yearFromParam } from "@/lib/year";

const HEADERS = ["Person", "Email", "IEEE number", "Event", "Event date", "Chapters", "Hours", "Status", "What they did", "Written on", "Verified on", "Verified by"];

const day = (d: Date | null) => (d ? formatDate(d, "yyyy-MM-dd") : null);

/** Volunteer hours, one line per person and event: /api/export/<branch>/hours?year=2026. The ExCom's private rating is never in it. */
export async function GET(request: Request, ctx: RouteContext<"/api/export/[slug]/hours">) {
  const { slug } = await ctx.params;
  const me = await getCurrentUser();
  if (!me) return new Response("Sign in first", { status: 401 });
  const branch = await getBranchBySlug(slug);
  const scope = branch && reportScope(me, branch.id);
  if (!branch || !scope) return new Response("Not found", { status: 404 });
  const year = yearFromParam(new URL(request.url).searchParams.get("year") ?? undefined, branch.yearStartMonth);
  const rows = await hoursRows(branch.id, year, scope);
  return csvResponse(
    `${branch.slug} hours ${year.label}`,
    HEADERS,
    rows.map((r) => [
      fullName(r.person),
      r.person.email,
      r.person.ieeeMemberNumber,
      r.event.title,
      day(r.event.startsAt),
      r.chapterNames.join(" + ") || "Student Branch",
      r.hours,
      r.status === "verified" ? "Verified" : "Waiting",
      r.impactStatement,
      day(r.submittedAt),
      day(r.verifiedAt),
      r.verifier ? fullName(r.verifier) : null,
    ]),
  );
}
