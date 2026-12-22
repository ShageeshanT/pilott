import Link from "next/link";
import { CalendarCheck, ChevronDown, Clock, HeartHandshake, Hourglass } from "lucide-react";
import type { YearReport } from "@/data/reports";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { BranchSymbol, ChapterMark } from "@/components/ui/chapter-logo";
import { StatCard } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { MONTHS } from "@/lib/constants";
import { chapterShort, cn, pluralize } from "@/lib/utils";
import { MonthChart } from "./month-chart";

const num = (n: number) => n.toLocaleString("en");

/** `before` is the year before, or null when nothing happened in it and there is nothing to compare with. */
export function ReportNumbers({ report, before, current, base }: { report: YearReport; before: YearReport | null; current: boolean; base: string }) {
  const t = report.totals;
  // This year is not over, so it says plainly that the other number is a whole year's.
  const then = (n: number) => (before ? `${num(n)} in ${current ? "all of " : ""}${before.year.label}` : undefined);
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatCard label="Events held" value={num(t.events)} hint={before ? then(before.totals.events) : undefined} icon={<CalendarCheck />} tone="primary" />
      <StatCard label="Volunteers" value={num(t.volunteers)} hint={before ? then(before.totals.volunteers) : undefined} icon={<HeartHandshake />} tone="cyan" />
      <StatCard label="Verified hours" value={num(t.hours)} hint={before ? then(before.totals.hours) : undefined} icon={<Clock />} tone="success" />
      <StatCard
        label="Hours still waiting"
        value={num(t.waiting)}
        hint={t.waitingPeople ? `From ${pluralize(t.waitingPeople, "person", "people")}` : "Nothing to verify"}
        icon={<Hourglass />}
        tone={t.waitingPeople ? "warning" : "default"}
        href={t.waitingPeople ? `${base}/hours` : undefined}
      />
    </div>
  );
}

export function ReportMonths({ report }: { report: YearReport }) {
  const months = report.months.map((m) => ({ ...m, label: MONTHS[m.month].slice(0, 3), long: `${MONTHS[m.month]} ${m.year}` }));
  const chart = (title: string, unit: string, key: "events" | "hours", none: string) => (
    <Card>
      <CardHeader title={title} />
      <CardContent className="pt-0 pb-5">
        {months.some((m) => m[key]) ? (
          <MonthChart name={title} unit={unit} points={months.map((m) => ({ label: m.label, long: m.long, value: m[key] }))} />
        ) : (
          <p className="py-3 text-[13px] text-ink-secondary">{none}</p>
        )}
      </CardContent>
    </Card>
  );
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        {chart("Events per month", "event", "events", "No event marked as completed yet.")}
        {chart("Verified hours per month", "hour", "hours", "No hours verified yet.")}
      </div>
      <Card className="mt-4">
        <details className="group">
          <summary className="flex cursor-pointer select-none items-center justify-between gap-3 rounded-[var(--radius-card)] px-5 py-3.5 text-[14px] font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
            Month by month in numbers
            <ChevronDown className="size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
          </summary>
          <Table>
            <THead>
              <TR>
                <TH>Month</TH>
                <TH className="text-right">Events</TH>
                <TH className="text-right">
                  <span className="sm:hidden">Hours</span>
                  <span className="hidden sm:inline">Verified hours</span>
                </TH>
              </TR>
            </THead>
            <TBody>
              {months.map((m) => (
                <TR key={m.long}>
                  <TD>{m.long}</TD>
                  <TD className="text-right tabular-nums">{num(m.events)}</TD>
                  <TD className="text-right tabular-nums">{num(m.hours)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </details>
      </Card>
    </>
  );
}

export function ReportChapters({ report, base }: { report: YearReport; base: string }) {
  const { totals, noChapter, joint } = report;
  const branchRan = noChapter && (noChapter.events || noChapter.hours);
  const rows = [
    ...report.chapters.map((c) => ({ ...c, key: c.id, name: chapterShort(c.name), title: c.name, mark: <ChapterMark name={c.name} size="xs" />, href: `${base}/chapters/${c.slug}` })),
    ...(branchRan ? [{ ...noChapter, key: "none", name: "Student Branch", title: "Events with no chapter", mark: <BranchSymbol size="xs" />, href: null }] : []),
  ];
  const most = Math.max(1, ...rows.map((r) => r.hours));
  // People are counted once in the total, so it is lower than the rows added up when they helped more than one chapter.
  const overlap = rows.reduce((sum, r) => sum + r.volunteers, 0) > totals.volunteers;
  return (
    <Card className="mt-4">
      <CardHeader title="Per chapter" />
      <Table>
        <THead>
          <TR>
            <TH>Chapter</TH>
            <TH className={count}>Events</TH>
            <TH className={count}>
              <span className="sm:hidden">People</span>
              <span className="hidden sm:inline">Volunteers</span>
            </TH>
            <TH className={cn(count, lastOnPhone, "sm:w-28")}>
              <span className="sm:hidden">Hours</span>
              <span className="hidden sm:inline">Verified hours</span>
            </TH>
            <TH aria-hidden className="hidden w-2/5 sm:table-cell" />
          </TR>
        </THead>
        <TBody>
          {rows.map((r) => (
            <TR key={r.key}>
              <TD className="font-medium max-sm:whitespace-normal" title={r.title}>
                {r.href ? (
                  <Link href={r.href} className="inline-flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1 hover:text-primary-text hover:underline touch:min-h-10">
                    {r.mark}
                    {r.name}
                  </Link>
                ) : (
                  <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                    {r.mark}
                    {r.name}
                  </span>
                )}
              </TD>
              <Count n={r.events} />
              <Count n={r.volunteers} />
              <Count n={r.hours} className={lastOnPhone} />
              <TD aria-hidden className="hidden sm:table-cell">
                <span className="block h-2 rounded-r-[4px] bg-primary" style={{ width: `${(r.hours / most) * 100}%` }} />
              </TD>
            </TR>
          ))}
        </TBody>
        <tfoot className="border-t border-line-strong font-semibold">
          <TR>
            <TD>Total</TD>
            <Count n={totals.events} />
            <Count n={totals.volunteers} />
            <Count n={totals.hours} className={lastOnPhone} />
            <TD aria-hidden className="hidden sm:table-cell" />
          </TR>
        </tfoot>
      </Table>
      {joint || overlap ? (
        <p className="border-t border-line px-5 py-3 text-[12.5px] text-ink-secondary">
          {joint ? `${pluralize(joint, "event was", "events were")} run by chapters together. ${joint === 1 ? "It counts" : "They count"} for each of those chapters, but only once in the total.` : null}
          {joint && overlap ? " " : null}
          {overlap ? "Someone who helped more than one chapter is also counted once in the total." : null}
        </p>
      ) : null}
    </Card>
  );
}

// Tighter on phones, so all four columns fit a 320px screen.
const count = "px-1.5 text-right tabular-nums sm:px-2.5";

// The bar beside the hours is hidden on phones, so there the hours keep the card's edge spacing.
const lastOnPhone = "pr-5 sm:pr-2.5";

function Count({ n, className }: { n: number; className?: string }) {
  return <TD className={cn(count, n ? null : "text-ink-muted", className)}>{num(n)}</TD>;
}
