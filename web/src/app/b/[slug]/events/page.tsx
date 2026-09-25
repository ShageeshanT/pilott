import Link from "next/link";
import { CalendarDays, MapPin, Plus, Users, Video } from "lucide-react";
import { listEvents } from "@/data/events";
import type { EventStatus } from "@/db/schema";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { LinkTabs } from "@/components/ui/tabs";
import { getBranchContext } from "@/lib/branch-context";
import { EVENT_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_TYPE_COLORS, EVENT_TYPE_LABELS } from "@/lib/constants";
import { chapterShort, cn, formatDate, fullName } from "@/lib/utils";

const FILTERS = ["open", "proposed", "completed", "reported", "cancelled", "all"] as const;

export default async function EventsPage({ params, searchParams }: PageProps<"/b/[slug]/events">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const { branch, base } = ctx;
  const status = (FILTERS as readonly string[]).includes(String(sp.status)) ? (sp.status as (typeof FILTERS)[number]) : "open";
  const rows = await listEvents(branch.id, { status: status as EventStatus | "open" | "all" });

  return (
    <>
      <PageHeader
        eyebrow={branch.name}
        title="Events"
        description="Sessions, visits, workshops and competitions. Every event gets a lead, an organizing committee and its own tasks."
        actions={
          ctx.canContribute ? (
            <ButtonLink href={`${base}/events/new`} variant="gradient" pill>
              <Plus /> {ctx.isManager ? "New event" : "Propose an event"}
            </ButtonLink>
          ) : null
        }
      />
      <LinkTabs
        items={[
          { href: `${base}/events`, label: "Open", param: ["status", null] },
          { href: `${base}/events?status=proposed`, label: "Proposed", param: ["status", "proposed"] },
          { href: `${base}/events?status=completed`, label: "Completed", param: ["status", "completed"] },
          { href: `${base}/events?status=reported`, label: "Reported", param: ["status", "reported"] },
          { href: `${base}/events?status=cancelled`, label: "Cancelled", param: ["status", "cancelled"] },
          { href: `${base}/events?status=all`, label: "All", param: ["status", "all"] },
        ]}
      />

      {rows.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ event, lead, chapterName, taskTotal, taskDone, ocSize }, i) => {
            const pct = taskTotal ? Math.round((taskDone / taskTotal) * 100) : 0;
            const hot = event.status === "scheduled" || event.status === "planning";
            return (
              <Link key={event.id} href={`${base}/events/${event.id}`} className={cn("card-hover flex flex-col rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-card)] animate-fade-up", `stagger-${Math.min(i, 8)}`)}>
                <div className="flex items-start gap-4">
                  <div className={cn("flex w-12 shrink-0 flex-col items-center rounded-xl py-1.5", hot ? "brand-gradient-cool text-white shadow-[var(--shadow-glow)]" : event.status === "proposed" ? "brand-gradient-warm text-ink" : "bg-hover text-ink-secondary")}>
                    <span className="text-[10px] font-bold uppercase leading-none">{event.startsAt ? formatDate(event.startsAt, "MMM") : "TBD"}</span>
                    <span className="font-display text-xl font-bold leading-tight">{event.startsAt ? formatDate(event.startsAt, "d") : "–"}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge color={EVENT_STATUS_COLORS[event.status]} size="xs" dot>
                        {EVENT_STATUS_LABELS[event.status]}
                      </Badge>
                      <Badge color={EVENT_TYPE_COLORS[event.type]} size="xs">
                        {EVENT_TYPE_LABELS[event.type]}
                      </Badge>
                    </div>
                    <h3 className="mt-1.5 line-clamp-2 text-[14px] font-semibold leading-snug">{event.title}</h3>
                    <div className="mt-1.5 space-y-0.5 text-xs text-ink-muted">
                      {chapterName ? <div className="truncate">{chapterShort(chapterName)} chapter</div> : null}
                      {event.venue || event.isOnline ? (
                        <div className="flex items-center gap-1 truncate">
                          {event.isOnline ? <Video className="size-3.5 shrink-0" /> : <MapPin className="size-3.5 shrink-0" />}
                          <span className="truncate">{event.isOnline ? "Online" : event.venue}</span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-3 border-t border-line pt-3">
                  {taskTotal ? (
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
                      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-hover">
                        <span className={cn("block h-full rounded-full", pct === 100 ? "bg-success" : "brand-gradient-cool")} style={{ width: `${pct}%` }} />
                      </span>
                      {taskDone}/{taskTotal}
                    </span>
                  ) : (
                    <span className="text-xs text-ink-muted">No tasks yet</span>
                  )}
                  <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                    <Users className="size-3.5" /> {ocSize}
                  </span>
                  {lead ? (
                    <span className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary" title={`Lead: ${fullName(lead)}`}>
                      <Avatar user={lead} size="xs" /> {lead.firstName}
                    </span>
                  ) : null}
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={<CalendarDays />}
            title={status === "open" ? "No open events" : `No ${status === "all" ? "" : status + " "}events`}
            description={ctx.canContribute ? "Propose the next one. It starts as a proposal for the officers to approve." : "Events appear here once someone proposes one."}
            action={ctx.canContribute ? <ButtonLink href={`${base}/events/new`}>Propose an event</ButtonLink> : undefined}
          />
        </Card>
      )}
    </>
  );
}

export const metadata = { title: "Events" };
