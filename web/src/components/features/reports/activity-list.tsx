import Link from "next/link";
import { ArrowRight, History } from "lucide-react";
import type { activityPage } from "@/data/reports";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/page-header";
import { Pager } from "@/components/ui/pager";
import { formatDateTime, fullName } from "@/lib/utils";

/** Who did what and when, newest first. `pageHref` keeps the year and the filters in the link. */
export function ActivityList({ activity, filtered, yearLabel, base, pageHref }: { activity: Awaited<ReturnType<typeof activityPage>>; filtered: boolean; yearLabel: string; base: string; pageHref: (page: number) => string }) {
  const { rows, total, page, pages } = activity;
  if (!rows.length) {
    return (
      <Card>
        <EmptyState icon={<History />} title={filtered ? "Nothing matches" : `No activity in ${yearLabel}`} description={filtered ? "Try another kind or another person." : "Approvals, reports, verified hours and new people show here as they happen."} />
      </Card>
    );
  }
  return (
    <Card>
      <ul className="divide-y divide-line overflow-hidden rounded-t-[var(--radius-card)]">
        {rows.map((a) => {
          const body = (
            <>
              {a.actor ? <Avatar user={a.actor} size="sm" className="mt-0.5" /> : <span className="mt-0.5 size-7 shrink-0 rounded-full bg-hover" />}
              <span className="min-w-0 flex-1">
                <span className="block break-words text-[13.5px]">{a.summary}</span>
                <span className="mt-0.5 block break-words text-xs text-ink-muted">
                  {a.actor ? `${fullName(a.actor)} · ` : null}
                  <time dateTime={a.createdAt.toISOString()}>{formatDateTime(a.createdAt)}</time>
                </span>
              </span>
            </>
          );
          return (
            <li key={a.id}>
              {a.eventId ? (
                <Link href={`${base}/events/${a.eventId}`} className="flex items-start gap-3 px-5 py-3 transition-colors duration-150 hover:bg-raised/60">
                  {body}
                  <ArrowRight className="mt-1.5 size-4 shrink-0 text-ink-muted" />
                </Link>
              ) : (
                <div className="flex items-start gap-3 px-5 py-3">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      <Pager total={total} page={page} pages={pages} prev={page > 0 ? pageHref(page - 1) : null} next={page + 1 < pages ? pageHref(page + 1) : null} unit="action" />
    </Card>
  );
}
