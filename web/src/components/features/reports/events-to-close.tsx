import Link from "next/link";
import { ArrowRight, ChevronDown, CircleCheck } from "lucide-react";
import { stillOpen, type ReportEvent } from "@/data/reports";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Organisers } from "@/components/ui/chapter-logo";
import { EmptyState } from "@/components/ui/page-header";
import { EVENT_STATUS_LABELS } from "@/lib/constants";
import { formatDate, pluralize } from "@/lib/utils";

/** The year's events that are over, with what each still needs before it can be closed. */
export function EventsToClose({ events, yearLabel, base }: { events: ReportEvent[]; yearLabel: string; base: string }) {
  const open = events.filter(stillOpen);
  const closed = events.filter((e) => e.held && e.closedAt);
  if (!open.length && !closed.length) {
    return (
      <Card>
        <EmptyState art="chart" title={`No finished events in ${yearLabel}`} description="An event shows here once its day has passed or it is marked as completed." />
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Not closed yet" description={open.length ? "Closing an event makes its hours final. Open the event to finish what is left." : undefined} />
        <CardContent className="space-y-2 pt-0">
          {open.length ? (
            open.map((e) => <EventRow key={e.id} event={e} base={base} />)
          ) : (
            <p className="flex items-center gap-2 py-3 text-[13px] text-ink-secondary">
              <CircleCheck className="size-4 shrink-0 text-success" /> Every event of {yearLabel} is closed.
            </p>
          )}
        </CardContent>
      </Card>
      {closed.length ? (
        <Card>
          <details className="group" open={!open.length}>
            <summary className="flex cursor-pointer select-none items-center justify-between gap-3 rounded-[var(--radius-card)] px-5 py-3.5 text-[14px] font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
              {pluralize(closed.length, "closed event")}
              <ChevronDown className="size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
            </summary>
            <CardContent className="space-y-2 pt-0">
              {closed.map((e) => (
                <EventRow key={e.id} event={e} base={base} />
              ))}
            </CardContent>
          </details>
        </Card>
      ) : null}
    </div>
  );
}

function EventRow({ event: e, base }: { event: ReportEvent; base: string }) {
  const meta = [
    e.startsAt ? formatDate(e.startsAt) : "No date",
    e.verified ? `${pluralize(e.verified, "hour")} verified` : null,
  ];
  return (
    <Link href={`${base}/events/${e.id}`} className="flex items-center gap-3 rounded-2xl bg-raised/70 px-4 py-3 transition-colors duration-200 hover:bg-line-strong/60">
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
        <span className="min-w-0 flex-1 basis-52">
          <span className="line-clamp-2 break-words text-sm font-semibold">{e.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
            <Organisers chapters={e.chapterNames} size="xs" />
            {meta.filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="flex max-w-full flex-wrap gap-1.5">
          <Left event={e} />
        </span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-ink-muted" />
    </Link>
  );
}

function Left({ event: e }: { event: ReportEvent }) {
  if (e.closedAt) {
    return (
      <Badge color="mint" size="xs">
        Closed
      </Badge>
    );
  }
  if (e.overdue) {
    return (
      <Badge color="rose" size="xs">
        Over, but still marked {EVENT_STATUS_LABELS[e.status].toLowerCase()}
      </Badge>
    );
  }
  // The same rule the event page closes by: a filed report, and nobody's hours waiting.
  const reported = e.status === "reported" && e.reportSubmittedAt;
  return (
    <>
      {reported ? null : (
        <Badge color="amber" size="xs">
          {e.reportSubmittedAt ? "Not marked as reported" : "Report missing"}
        </Badge>
      )}
      {e.waitingPeople ? (
        <Badge color="orange" size="xs">
          Hours to verify: {pluralize(e.waitingPeople, "person", "people")}
        </Badge>
      ) : null}
      {reported && !e.waitingPeople ? (
        <Badge color="sky" size="xs">
          Ready to close
        </Badge>
      ) : null}
    </>
  );
}
