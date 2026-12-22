import Link from "next/link";
import { MapPin, Video } from "lucide-react";
import type { EngagementEvent } from "@/data/volunteering";
import { Organisers } from "@/components/ui/chapter-logo";
import { DateTile } from "@/components/ui/date-tile";
import { DONE_EVENT_STATUSES, EVENT_TYPE_LABELS } from "@/lib/constants";
import { noDate } from "@/lib/event-places";
import { cn, formatDate } from "@/lib/utils";

/** One event in a list (Events, Open events): who runs it, when and where, and where the viewer stands. */
export function ProjectTile({
  event,
  chapterNames,
  href,
  badge,
  facts,
  tone,
  footer,
  className,
}: {
  event: Pick<EngagementEvent, "title" | "type" | "status" | "startsAt" | "venue" | "isOnline">;
  chapterNames: string[];
  href: string;
  /** Top-right: the status, "Invited", the viewer's role. */
  badge?: React.ReactNode;
  /** Under the place: places filled, attendance. */
  facts?: React.ReactNode;
  tone?: "hot" | "warm" | "idle";
  /** Buttons under the tile: accept, decline, withdraw. Outside the link, so they can be tapped on their own. */
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <article className={cn("flex h-full flex-col overflow-hidden card bg-surface", className)}>
      <Link href={href} className="card-hover group flex flex-1 flex-col">
        <div className="flex min-h-12 items-center justify-between gap-2 bg-primary-soft px-4 py-2">
          <Organisers chapters={chapterNames} className="text-[12.5px] font-semibold text-primary-text" />
          {badge ? <span className="flex min-w-0 max-w-[65%] shrink-0 items-center justify-end gap-1.5">{badge}</span> : null}
        </div>
        <div className="flex flex-1 gap-3.5 p-4">
          <DateTile date={event.startsAt} over={DONE_EVENT_STATUSES.includes(event.status)} tone={tone ?? "hot"} className="self-start" />
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 break-words text-[15.5px] leading-snug transition-colors group-hover:text-primary-text">{event.title}</h3>
            <p className="mt-1 text-[12.5px] text-ink-muted">
              {EVENT_TYPE_LABELS[event.type]}
              {` · ${event.startsAt ? formatDate(event.startsAt, "EEE d MMM yyyy, h:mm a") : noDate(event.status)}`}
            </p>
            {event.isOnline || event.venue ? (
              <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-ink-muted">
                {event.isOnline ? <Video className="size-3.5 shrink-0" /> : <MapPin className="size-3.5 shrink-0" />}
                <span className="truncate">{event.isOnline ? "Online" : event.venue}</span>
              </p>
            ) : null}
            {facts ? <div className="mt-2.5">{facts}</div> : null}
          </div>
        </div>
      </Link>
      {footer ? <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">{footer}</div> : null}
    </article>
  );
}
