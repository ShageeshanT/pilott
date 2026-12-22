import { getBranchBySlug } from "@/data/branches";
import { listBranchChapters } from "@/data/chapters";
import { findPeople, membershipOf, readPeopleFilter, seatsOf } from "@/data/people-directory";
import { getCurrentUser } from "@/lib/auth";
import { csvResponse } from "@/lib/csv-export";
import { canManageBranch } from "@/lib/permissions";
import { formatDate, fullName } from "@/lib/utils";
import { STANDING_LABELS } from "@/lib/year";

/** The People page as a spreadsheet, with the same filters: /api/export/<branch>/people?chapter=cs&standing=gold. For the SB ExCom. */
export async function GET(request: Request, ctx: RouteContext<"/api/export/[slug]/people">) {
  const { slug } = await ctx.params;
  const me = await getCurrentUser();
  if (!me) return new Response("Sign in first", { status: 401 });
  const branch = await getBranchBySlug(slug);
  if (!branch || !canManageBranch(me, branch.id)) return new Response("Not found", { status: 404 });

  const params = new URL(request.url).searchParams;
  const chapters = (await listBranchChapters(branch.id)).map((c) => ({ id: c.chapter.id, slug: c.chapter.slug, code: c.catalog.code, society: c.catalog.name }));
  const filter = readPeopleFilter((key) => params.get(key), chapters, branch.maxActiveEvents > 0);
  const { year, people } = await findPeople(branch, filter, { searchNumbers: true });
  return csvResponse(
    `${branch.slug} people`,
    ["Name", "Email", "Handle", "IEEE number", "Membership", "Roles", "Programme", "Graduation year", `Verified hours ${year.label}`, "Standing", "Events now", "Event limit", "Which events", "Joined Pilott"],
    people.map((p) => [
      fullName(p.user),
      p.user.email,
      p.user.handle,
      p.user.ieeeMemberNumber,
      membershipOf(p),
      p.isBranchAccount ? "Student Branch account" : seatsOf(p.roles).join("; ") || "Volunteer",
      p.user.degreeProgram,
      p.user.graduationYear,
      p.isBranchAccount ? null : p.hours,
      p.isBranchAccount ? null : STANDING_LABELS[p.standing],
      p.isBranchAccount ? null : p.activeEvents.length,
      p.isBranchAccount || branch.maxActiveEvents <= 0 ? null : branch.maxActiveEvents,
      p.activeEvents.join("; "),
      formatDate(p.user.createdAt, "yyyy-MM-dd"),
    ]),
  );
}
