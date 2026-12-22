import Link from "next/link";
import { CalendarDays, Check, ClipboardList, Clock, FileText, MapPin, Video } from "lucide-react";
import { letterCovering, type AppreciationLetter, type Engagement, type VolunteerRecord } from "@/data/volunteering";
import { LetterActions, type LetterChip } from "@/components/features/volunteer/letter-forms";
import { Badge } from "@/components/ui/badge";
import { buttonVariants, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Organisers } from "@/components/ui/chapter-logo";
import { Notice } from "@/components/ui/notice";
import { EmptyState, Section } from "@/components/ui/page-header";
import { awardPeriod, DONE_EVENT_STATUSES, EVENT_STATUS_COLORS, EVENT_STATUS_LABELS } from "@/lib/constants";
import { noDate } from "@/lib/event-places";
import { formatDate, pluralize } from "@/lib/utils";

/** Finished events shown before the older ones fold away. */
const RECENT = 6;

/** One event on the person's own record. A finished one also carries the feedback and the letter. */
function EngagementCard({ e, base, letter = null }: { e: Engagement; base: string; letter?: LetterChip | null }) {
  const { event, feedback } = e;
  const done = DONE_EVENT_STATUSES.includes(event.status);
  const verified = feedback?.status === "verified" ? feedback : null;
  return (
    <article className="flex min-w-0 flex-col gap-2.5 card bg-surface p-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <Link href={`${base}/events/${event.id}`} className="flex min-h-[24px] min-w-0 flex-1 items-center text-[15px] font-semibold leading-snug hover:text-primary-text touch:min-h-10">
            <span className="line-clamp-2 break-words">{event.title}</span>
          </Link>
          <Badge color={done ? "mint" : EVENT_STATUS_COLORS[event.status]} size="xs" className="mt-0.5 shrink-0 touch:mt-2.5">
            {done ? "Completed" : EVENT_STATUS_LABELS[event.status]}
          </Badge>
        </div>
        <Organisers chapters={e.chapterNames} size="xs" branch="Student Branch event" className="mt-1.5 text-[12.5px] text-ink-muted" />
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-3.5" />
          {event.startsAt ? formatDate(event.startsAt) : noDate(event.status)}
        </span>
        {!done && (event.isOnline || event.venue) ? (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            {event.isOnline ? <Video className="size-3.5 shrink-0" /> : <MapPin className="size-3.5 shrink-0" />}
            <span className="truncate">{event.isOnline ? "Online" : event.venue}</span>
          </span>
        ) : null}
        {verified ? (
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5" />
            {pluralize(verified.hours, "verified hour")}
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-wrap gap-1.5">
        <Badge color="sky" size="xs" className="max-w-full">
          {e.role}
        </Badge>
        {e.teams.map((t) => (
          <Badge key={t} color="purple" size="xs" className="max-w-full">
            {t}
          </Badge>
        ))}
        {verified?.skills.map((s) => (
          <Badge key={s} color="cyan" size="xs" outline>
            {s}
          </Badge>
        ))}
      </div>

      {verified ? <p className="whitespace-pre-line break-words text-[13px] text-ink-secondary">{verified.impactStatement}</p> : null}
      {verified?.excomComment ? (
        <blockquote className="border-l-2 border-line-strong pl-3 text-[13px] italic text-ink-secondary">
          <p className="break-words">“{verified.excomComment}”</p>
          <footer className="mt-1 text-[12px] not-italic text-ink-muted">From the committee</footer>
        </blockquote>
      ) : null}

      {done && !feedback ? (
        event.closedAt ? (
          <p className="text-[12.5px] text-ink-muted">This event is closed, so it no longer takes feedback.</p>
        ) : (
          <Notice
            tone="warning"
            icon={<ClipboardList />}
            title="Waiting for your feedback"
            action={
              <ButtonLink href={`${base}/volunteer/feedback/${event.id}`} size="sm" variant="secondary">
                Share feedback
              </ButtonLink>
            }
          >
            Say what you did, so your hours count.
          </Notice>
        )
      ) : null}

      {feedback?.status === "submitted" ? (
        <p className="flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-ink-muted">
          <Check className="size-3.5 shrink-0 text-success" />
          {pluralize(feedback.hours, "hour")} sent, waiting for the ExCom.
          {event.closedAt ? null : (
            <Link href={`${base}/volunteer/feedback/${event.id}`} className="inline-flex min-h-[24px] items-center px-1 font-medium text-primary-text hover:underline touch:min-h-10 touch:px-2.5">
              Edit
            </Link>
          )}
        </p>
      ) : null}

      {done ? (
        <div className="mt-auto pt-1">
          <LetterActions eventId={event.id} eventTitle={event.title} letter={letter} />
        </div>
      ) : null}
    </article>
  );
}

/** The person's events: what they are on now, then what is finished, with the oldest folded away. */
export function Engagements({ record, letters, base, canPrint }: { record: VolunteerRecord; letters: AppreciationLetter[]; base: string; /** There are events enough to put several on one letter. */ canPrint: boolean }) {
  const { active, past } = record;
  if (!active.length && !past.length) {
    return (
      <Card>
        <EmptyState
          art="clock"
          title="No events yet"
          description="Join an event to start your record. Once it is over you can write down your hours and ask for a letter."
          action={<ButtonLink href={`${base}/registry`}>Join an event</ButtonLink>}
        />
      </Card>
    );
  }
  const card = (e: Engagement) => <EngagementCard key={e.event.id} e={e} base={base} letter={letterCovering(letters, e.event.id)} />;
  const older = past.slice(RECENT);
  return (
    <div className="space-y-6">
      {active.length ? (
        <Section title="Now">
          <div className="grid gap-3 sm:grid-cols-2">{active.map(card)}</div>
        </Section>
      ) : null}
      {past.length ? (
        <Section
          title="Finished"
          actions={
            canPrint ? (
              <ButtonLink href={`${base}/service-letter`} variant="ghost" size="sm">
                <FileText /> One letter for several
              </ButtonLink>
            ) : undefined
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">{past.slice(0, RECENT).map(card)}</div>
          {older.length ? (
            <details className="group mt-3">
              <summary className={buttonVariants({ variant: "outline", size: "sm", className: "cursor-pointer select-none marker:content-none [&::-webkit-details-marker]:hidden" })}>
                <span className="group-open:hidden">Show {pluralize(older.length, "older event")}</span>
                <span className="hidden group-open:inline">Hide older events</span>
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">{older.map(card)}</div>
            </details>
          ) : null}
        </Section>
      ) : null}
    </div>
  );
}

/** What verified work added up to since they joined: totals, skills and awards. */
export function SideCards({ record, startMonth }: { record: VolunteerRecord; /** The month the branch's year starts in. */ startMonth: number }) {
  const { insights, awards, joinedAt, past } = record;
  const totals = [
    ["Verified hours", insights.totalHours],
    ["Finished events", past.length],
    ["Awards", awards.length],
    ["Joined", joinedAt ? formatDate(joinedAt, "MMM yyyy") : "Not yet"],
  ] as const;
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="All time" />
        <dl className="divide-y divide-line px-5 pb-2">
          {totals.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-3 py-2 text-[13.5px]">
              <dt className="text-ink-secondary">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card>
        <CardHeader title="Skills" />
        <CardContent className="pb-4 pt-0">
          {insights.skills.length ? (
            <div className="flex flex-wrap gap-1.5">
              {insights.skills.map((s) => (
                <Badge key={s} color="cyan">
                  {s}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-ink-secondary">The skills you pick in your feedback show here once the ExCom has verified it.</p>
          )}
        </CardContent>
      </Card>

      {awards.length ? (
        <Card>
          <CardHeader title="Awards" />
          <ul className="divide-y divide-line px-5 pb-2">
            {awards.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[13.5px] font-medium">{a.title}</p>
                  <p className="text-[12.5px] text-ink-muted">{awardPeriod(a.periodMonth, a.periodYear, startMonth)}</p>
                </div>
                <CertificateLink awardId={a.id} title={a.title} />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

/** Opens the certificate for one award. Only for the person who got it and the SB ExCom: the PDF checks that again. */
export function CertificateLink({ awardId, title }: { awardId: string; title: string }) {
  return (
    <a href={`/api/award/${awardId}`} target="_blank" rel="noopener" aria-label={`Certificate for ${title} (PDF)`} className={buttonVariants({ variant: "outline", size: "xs", className: "shrink-0" })}>
      <FileText /> Certificate
    </a>
  );
}
