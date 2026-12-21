import Link from "next/link";
import { ArrowUpRight, MapPin, Users, Video } from "lucide-react";
import type { EngagementEvent } from "@/data/volunteering";
import { Badge } from "@/components/ui/badge";
import { DateTile } from "@/components/ui/date-tile";
import { EVENT_TYPE_COLORS, EVENT_TYPE_LABELS } from "@/lib/constants";
import { chapterShort, cn } from "@/lib/utils";

/** An event in the project registry: who runs it, when, and where the viewer stands with it. */
export function ProjectTile({
  event,
  chapterNames,
  href,
  badge,
  ocSize,
  muted,
  footer,
  className,
}: {
  event: EngagementEvent;
  chapterNames: string[];
  href: string;
  /** Top-right: "Invited", "Registered", the viewer's role. */
  badge?: React.ReactNode;
  ocSize?: number;
  /** Softer look when the viewer cannot join right now (all OC slots in use). */
  muted?: boolean;
  /** Buttons under the tile: accept, decline, withdraw. */
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <article className={cn("flex h-full flex-col overflow-hidden card bg-surface", className)}>
      <Link href={href} className={cn("group flex flex-1 flex-col", muted ? "opacity-75 hover:opacity-100" : "card-hover")}>
        <div className="flex h-12 items-center justify-between gap-2 bg-primary-soft px-4">
          <span className="truncate text-[12.5px] font-semibold text-primary-text">{chapterNames.length ? chapterNames.map(chapterShort).join(" × ") : "Student Branch"}</span>
          {badge}
        </div>
        <div className="flex flex-1 gap-3.5 p-4">
          <DateTile date={event.startsAt} tone={muted ? "idle" : "hot"} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="line-clamp-2 text-[15.5px] leading-snug transition-colors group-hover:text-primary-text">{event.title}</h3>
              <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-ink-muted opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
            </div>
            {event.isOnline || event.venue ? (
              <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-ink-muted">
                {event.isOnline ? <Video className="size-3.5 shrink-0" /> : <MapPin className="size-3.5 shrink-0" />}
                <span className="truncate">{event.isOnline ? "Online" : event.venue}</span>
              </p>
            ) : null}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Badge color={EVENT_TYPE_COLORS[event.type]} size="xs">
                {EVENT_TYPE_LABELS[event.type]}
              </Badge>
              {typeof ocSize === "number" ? (
                <span className="inline-flex items-center gap-1 text-[12px] tabular-nums text-ink-muted">
                  <Users className="size-3.5" /> {ocSize} volunteering
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </Link>
      {footer ? <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">{footer}</div> : null}
    </article>
  );
}
