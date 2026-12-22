import { notFound } from "next/navigation";
import { activityKinds, activityPage, activityPeople, reportScope, reportYears, stillOpen, yearReport, type ActivityKind, type ReportScope } from "@/data/reports";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { LinkTabs } from "@/components/ui/tabs";
import { ActivityList } from "@/components/features/reports/activity-list";
import { ReportDownloads } from "@/components/features/reports/downloads";
import { EventsToClose } from "@/components/features/reports/events-to-close";
import { ReportChapters, ReportMonths, ReportNumbers } from "@/components/features/reports/overview";
import { QuerySelect } from "@/components/features/reports/query-select";
import { getBranchContext } from "@/lib/branch-context";
import { chapterShort, formatDate, fullName, pluralize } from "@/lib/utils";
import { branchYear, currentYear, yearFromParam, type BranchYear } from "@/lib/year";

const TABS = ["overview", "events", "activity"] as const;

export default async function ReportsPage({ params, searchParams }: PageProps<"/b/[slug]/reports">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const { branch, base, user } = ctx;
  const scope = reportScope(user, branch.id);
  if (!scope) notFound();

  const now = currentYear(branch.yearStartMonth);
  const year = yearFromParam(sp.year, branch.yearStartMonth);
  const tab = TABS.find((t) => t === sp.tab) ?? "overview";
  const [report, years] = await Promise.all([yearReport(branch.id, year, scope), reportYears(branch.id, branch.yearStartMonth, scope)]);
  // A link can name a year with nothing in it. It stays in the list so the select shows where you are.
  const options = (years.some((y) => y.start === year.start) ? years : [...years, year]).sort((a, b) => b.start - a.start);

  const here = `${base}/reports`;
  // The current year needs no parameter, so the plain address always opens on it.
  const href = (patch: Record<string, string>) => {
    const query = new URLSearchParams({ ...(year.start === now.start ? {} : { year: String(year.start) }), ...patch }).toString();
    return query ? `${here}?${query}` : here;
  };
  const file = (name: string) => `/api/export/${branch.slug}/${name}?year=${year.start}`;
  const downloads = [
    { href: file("events"), label: "Events" },
    { href: file("hours"), label: "Volunteer hours" },
    ...(ctx.isAdmin
      ? [
          { href: file("activity"), label: "Activity" },
          { href: `/api/export/${branch.slug}/people`, label: "People (everyone, any year)" },
        ]
      : []),
  ];
  const open = report.events.filter(stillOpen).length;

  return (
    <>
      <PageHeader
        title="Reports"
        description={scope.chapterIds ? `Only events run by ${report.chapters.map((c) => chapterShort(c.name)).join(" and ")}.` : undefined}
        actions={
          <>
            <QuerySelect name="year" label="Year" value={String(year.start)} options={options.map((y) => ({ value: String(y.start), label: y.label }))} />
            <ReportDownloads title={`Spreadsheets for ${year.label}`} items={downloads} />
          </>
        }
      />
      {/* The year is picked in a box that does not print, so the paper says it in words. */}
      <p className="-mt-4 mb-5 hidden text-[13px] text-ink-secondary print:block">
        {branch.name}, {year.label}. Printed {formatDate(new Date())}.
      </p>
      <LinkTabs
        items={[
          { href: href({}), label: "Overview", param: ["tab", null] },
          { href: href({ tab: "events" }), label: "Events to close", count: open || undefined, param: ["tab", "events"] },
          { href: href({ tab: "activity" }), label: "Activity", param: ["tab", "activity"] },
        ]}
      />
      {tab === "overview" ? <Overview {...{ report, scope, year, now, base }} branch={branch} openHref={open ? href({ tab: "events" }) : null} open={open} /> : null}
      {tab === "events" ? <EventsToClose events={report.events} yearLabel={year.label} base={base} /> : null}
      {tab === "activity" ? <Activity {...{ scope, year, base, sp }} branchId={branch.id} href={href} /> : null}
    </>
  );
}

async function Overview({
  report,
  scope,
  year,
  now,
  base,
  branch,
  open,
  openHref,
}: {
  report: Awaited<ReturnType<typeof yearReport>>;
  scope: ReportScope;
  year: BranchYear;
  now: BranchYear;
  base: string;
  branch: { id: string; yearStartMonth: number };
  open: number;
  openHref: string | null;
}) {
  const t = report.totals;
  if (!t.events && !t.hours && !t.waitingPeople) {
    return (
      <Card>
        <EmptyState
          art="chart"
          title={`Nothing to report for ${year.label}`}
          description="Events count here once they are marked as completed, and hours once volunteers write them down."
          action={
            openHref ? (
              <ButtonLink href={openHref} variant="secondary">
                {pluralize(open, "event")} to look at
              </ButtonLink>
            ) : undefined
          }
        />
      </Card>
    );
  }
  const last = await yearReport(branch.id, branchYear(year.start - 1, branch.yearStartMonth), scope);
  const before = last.totals.events || last.totals.hours ? last : null;
  // One chapter's breakdown would only repeat the numbers at the top.
  const single = report.chapters.length === 1 && scope.chapterIds;
  return (
    <>
      <ReportNumbers report={report} before={before} current={year.start === now.start} base={base} />
      <ReportMonths report={report} />
      {single ? null : <ReportChapters report={report} base={base} />}
      {single && report.joint ? <p className="mt-4 text-[12.5px] text-ink-secondary">{pluralize(report.joint, "event was", "events were")} run together with another chapter and count here in full.</p> : null}
    </>
  );
}

async function Activity({
  scope,
  year,
  base,
  sp,
  branchId,
  href,
}: {
  scope: ReportScope;
  year: BranchYear;
  base: string;
  sp: Record<string, string | string[] | undefined>;
  branchId: string;
  href: (patch: Record<string, string>) => string;
}) {
  const kinds = activityKinds(scope);
  const people = await activityPeople(branchId, year, scope);
  const kind: ActivityKind | null = kinds.find((k) => k.key === sp.kind)?.key ?? null;
  const personId = people.find((p) => p.id === sp.person)?.id ?? null;
  const page = typeof sp.page === "string" && /^\d{1,6}$/.test(sp.page) ? Math.max(0, Number(sp.page) - 1) : 0;
  const activity = await activityPage(branchId, year, scope, { kind, personId, page });
  const filters = { tab: "activity", ...(kind ? { kind } : {}), ...(personId ? { person: personId } : {}) };
  return (
    <>
      <div className="mb-3 grid gap-2 sm:flex">
        <QuerySelect name="kind" label="Kind" value={kind ?? ""} options={[{ value: "", label: "Every kind" }, ...kinds.map((k) => ({ value: k.key, label: k.label }))]} />
        <QuerySelect name="person" label="Person" className="sm:w-56" value={personId ?? ""} options={[{ value: "", label: "Everyone" }, ...people.map((p) => ({ value: p.id, label: fullName(p) }))]} />
      </div>
      <ActivityList activity={activity} filtered={!!(kind || personId)} yearLabel={year.label} base={base} pageHref={(p) => href({ ...filters, ...(p ? { page: String(p + 1) } : {}) })} />
    </>
  );
}

export const metadata = { title: "Reports" };
