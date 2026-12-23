import { getBranchBySlug } from "@/data/branches";
import { reportScope, yearReport } from "@/data/reports";
import { getCurrentUser } from "@/lib/auth";
import { chairsByName } from "@/lib/chair-names";
import { EVENT_STATUS_LABELS, EVENT_TYPE_LABELS } from "@/lib/constants";
import { csvResponse } from "@/lib/csv-export";
import { formatDate, fullName } from "@/lib/utils";
import { yearFromParam } from "@/lib/year";

const HEADERS = ["Event", "Type", "Status", "Chapters", "Starts", "Ends", "Venue", "Chair", "Volunteers", "Verified hours", "Hours waiting", "Attendees", "Guests", "Budget estimate (LKR)", "Budget spent (LKR)", "Report filed", "Closed"];

const day = (d: Date | null) => (d ? formatDate(d, "yyyy-MM-dd") : null);
const time = (d: Date | null) => (d ? formatDate(d, "yyyy-MM-dd HH:mm") : null);

/** The year's events as a spreadsheet: /api/export/<branch>/events?year=2026. A chapter ExCom gets only its chapters' events. */
export async function GET(request: Request, ctx: RouteContext<"/api/export/[slug]/events">) {
  const { slug } = await ctx.params;
  const me = await getCurrentUser();
  if (!me) return new Response("Sign in first", { status: 401 });
  const branch = await getBranchBySlug(slug);
  const scope = branch && reportScope(me, branch.id);
  if (!branch || !scope) return new Response("Not found", { status: 404 });
  const year = yearFromParam(new URL(request.url).searchParams.get("year") ?? undefined, branch.yearStartMonth);
  const { events } = await yearReport(branch.id, year, scope);
  return csvResponse(
    `${branch.slug} events ${year.label}`,
    HEADERS,
    events.map((e) => [
      e.title,
      EVENT_TYPE_LABELS[e.type],
      EVENT_STATUS_LABELS[e.status],
      e.chapterNames.join(" + ") || "Student Branch",
      time(e.startsAt),
      time(e.endsAt),
      [e.isOnline ? "Online" : null, e.venue].filter(Boolean).join(", "),
      [...(e.lead ? [fullName(e.lead)] : []), ...chairsByName(e.chairNames, e.lead)].join(", ") || null,
      e.volunteers,
      e.verified,
      e.waiting,
      e.attendeeCount,
      e.guestCount,
      e.budgetEstimate,
      e.budgetActual,
      day(e.reportSubmittedAt),
      day(e.closedAt),
    ]),
  );
}
