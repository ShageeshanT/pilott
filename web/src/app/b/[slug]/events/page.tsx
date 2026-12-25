import Link from "next/link";
import { CalendarDays, MapPin, Users, Video } from "lucide-react";
import { listEvents } from "@/data/events";
import type { EventStatus } from "@/db/schema";
import { ApproveEventButton } from "@/components/features/approve-event-button";
import { QuickEventDialog } from "@/components/features/quick-event-dialog";
import { ReportEventDialog } from "@/components/features/report-event-dialog";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DateTile } from "@/components/ui/date-tile";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { LinkTabs } from "@/components/ui/tabs";
import { getBranchContext } from "@/lib/branch-context";
import { EVENT_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_TYPE_COLORS, EVENT_TYPE_LABELS } from "@/lib/constants";
import { canApproveEvent, canManageEvent } from "@/lib/permissions";
import { chapterShort, cn, fullName } from "@/lib/utils";

const FILTERS = ["open", "proposed", "completed", "reported", "cancelled", "all"] as const;

export default async function EventsPage({ params, searchParams }: PageProps<"/b/[slug]/events">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const { branch, base, user } = ctx;
  const status = (FILTERS as readonly string[]).includes(String(sp.status)) ? (sp.status as (typeof FILTERS)[number]) : "open";
  const rows = await listEvents(branch.id, { status: status as EventStatus | "open" | "all" });

  return (
    <>
      <PageHeader
        title="Events"
        actions={
          ctx.canCreateEvent ? (
            <QuickEventDialog
              branchId={branch.id}
              branchSlug={branch.slug}
              canApproveNow={user.isOwner}
              label={user.isOwner ? "New event" : "Propose an event"}
            />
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
          {rows.map(({ event, lead, chapterNames, chapterIds, taskTotal, taskDone, ocSize }) => {
            const pct = taskTotal ? Math.round((taskDone / taskTotal) * 100) : 0;
            const hot = event.status === "scheduled" || event.status === "planning";
            const scope = { ...event, chapterIds };
            const approvable = event.status === "proposed" && canApproveEvent(user, scope);
            const reportable = event.status === "completed" && canManageEvent(user, scope);
            return (
              <article key={event.id} className="flex flex-col card bg-surface p-4">
                <Link href={`${base}/events/${event.id}`} className="card-hover flex items-start gap-3.5 rounded-[var(--radius-control)]">
                  <DateTile date={event.startsAt} tone={hot ? "hot" : event.status === "proposed" ? "warm" : "idle"} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge color={EVENT_STATUS_COLORS[event.status]} size="xs" dot>
                        {EVENT_STATUS_LABELS[event.status]}
                      </Badge>
                      <Badge color={EVENT_TYPE_COLORS[event.type]} size="xs">
                        {EVENT_TYPE_LABELS[event.type]}
                      </Badge>
                    </div>
                    <h3 className="mt-2 line-clamp-2 text-[17px] leading-snug">{event.title}</h3>
                    <div className="mt-1.5 space-y-0.5 text-xs text-ink-muted">
                      {chapterNames.length ? <div className="truncate">{chapterNames.map(chapterShort).join("×")}</div> : null}
                      {event.venue || event.isOnline ? (
                        <div className="flex items-center gap-1 truncate">
                          {event.isOnline ? <Video className="size-3.5 shrink-0" /> : <MapPin className="size-3.5 shrink-0" />}
                          <span className="truncate">{event.isOnline ? "Online" : event.venue}</span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </Link>
                <div className="mt-3 flex items-center gap-3 border-t border-line pt-3">
                  {taskTotal ? (
                    <span className="inline-flex items-center gap-2 text-[12px] font-medium tabular-nums text-ink-muted">
                      <span className="h-[3px] w-16 overflow-hidden bg-line-strong/60">
                        <span className={cn("block h-full", pct === 100 ? "bg-success" : "brand-gradient-cool")} style={{ width: `${pct}%` }} />
                      </span>
                      {taskDone}/{taskTotal}
                    </span>
                  ) : (
                    <span className="text-xs text-ink-muted">No tasks yet</span>
                  )}
                  <span className="inline-flex items-center gap-1 text-[12px] tabular-nums text-ink-muted">
                    <Users className="size-3.5" /> {ocSize}
                  </span>
                  <span className="ml-auto inline-flex items-center gap-2">
                    {lead && !ctx.volunteerOnly ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary" title={`Lead: ${fullName(lead)}`}>
                        <Avatar user={lead} size="xs" /> {lead.firstName}
                      </span>
                    ) : null}
                    {approvable ? <ApproveEventButton eventId={event.id} /> : null}
                    {reportable ? <ReportEventDialog event={event} size="xs" /> : null}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={<CalendarDays />}
            title={status === "open" ? "No open events" : `No ${status === "all" ? "" : status + " "}events`}
            description={ctx.canCreateEvent ? "Propose the next one. It waits for the Student Branch account to approve." : ctx.canPropose ? "This branch needs an active Pilott subscription before new events can be proposed." : "Events appear here once someone proposes one."}
            action={ctx.canCreateEvent ? <QuickEventDialog branchId={branch.id} branchSlug={branch.slug} canApproveNow={user.isOwner} appearance="empty" /> : undefined}
          />
        </Card>
      )}
    </>
  );
}

export const metadata = { title: "Events" };
