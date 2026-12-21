import Link from "next/link";
import { Award as AwardIcon, BadgeCheck, Building2, CalendarClock, CalendarDays, CalendarRange, Check, ClipboardList, Clock, GraduationCap, Hash, History, MapPin, Sparkles, Star, Video } from "lucide-react";
import { letterCovering, type AppreciationLetter, type Engagement, type StandingSeat, type VolunteerRecord } from "@/data/volunteering";
import type { User } from "@/db/schema";
import { LetterActions, type LetterChip } from "@/components/features/volunteer/letter-forms";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { EmptyState } from "@/components/ui/page-header";
import { awardPeriod, EVENT_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_TYPE_COLORS, EVENT_TYPE_LABELS, MEMBERSHIP_STATUS_COLORS, MEMBERSHIP_STATUS_LABELS } from "@/lib/constants";
import { chapterShort, cn, formatDate, formatDay, pluralize } from "@/lib/utils";

type RecordUser = Pick<User, "id" | "firstName" | "lastName" | "email" | "avatarUrl" | "verifiedAt" | "memberStatus" | "ieeeMemberNumber" | "degreeProgram" | "graduationYear" | "university">;

function membershipLabel(user: Pick<User, "verifiedAt" | "memberStatus">) {
  if (!user.verifiedAt) return "Membership not verified";
  return user.memberStatus === "active" ? "Active IEEE member" : `IEEE member · ${MEMBERSHIP_STATUS_LABELS[user.memberStatus].toLowerCase()}`;
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="mt-0.5 shrink-0 text-ink-muted [&_svg]:size-4">{icon}</span>
      <div className="min-w-0">
        <dt className="kicker">{label}</dt>
        <dd className="truncate text-[13.5px] font-medium">{value || "—"}</dd>
      </div>
    </div>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-raised/70 px-3 py-2.5">
      <p className="text-[11.5px] text-ink-muted">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

/** The top of the record: who this is, and what their volunteering adds up to. */
export function SummaryBox({ user, record }: { user: RecordUser; record: VolunteerRecord }) {
  return (
    <Card className="overflow-hidden">
      <div className="h-20 bg-primary-soft" />
      <div className="px-5 pb-5">
        <div className="-mt-9 flex min-w-0 items-end gap-4">
          <Avatar user={user} size="xl" className="rounded-full bg-surface ring-4 ring-surface" />
          <div className="min-w-0 pb-0.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="truncate text-[1.45rem]">
                {user.firstName} {user.lastName}
              </h1>
              <Badge color={user.verifiedAt ? MEMBERSHIP_STATUS_COLORS[user.memberStatus] : "zinc"}>{membershipLabel(user)}</Badge>
            </div>
            <p className="mt-0.5 truncate text-[13px] text-ink-secondary">{user.email}</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          <Count label="Events" value={record.active.length + record.past.length} />
          <Count label="Verified hours" value={record.insights.totalHours} />
          <Count label="Awards" value={record.awards.length} />
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          <Fact icon={<Hash />} label="IEEE member no." value={user.ieeeMemberNumber} />
          <Fact icon={<GraduationCap />} label="Programme" value={user.degreeProgram} />
          <Fact icon={<CalendarClock />} label="Class of" value={user.graduationYear} />
          <Fact icon={<Building2 />} label="University" value={user.university?.replace("Sri Lanka Institute of Information Technology", "SLIIT")} />
        </dl>
      </div>
    </Card>
  );
}

function SectionTitle({ icon, count, children }: { icon: React.ReactNode; count: number; children: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <span className="text-primary-text [&_svg]:size-4">{icon}</span>
      <h2 className="kicker">{children}</h2>
      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-raised px-1.5 text-[11.5px] font-medium tabular-nums text-ink-secondary">{count}</span>
    </div>
  );
}

function term(seat: StandingSeat) {
  if (!seat.termStart && !seat.termEnd) return null;
  const from = seat.termStart ? formatDay(seat.termStart, "MMM yyyy") : null;
  const to = seat.termEnd ? formatDay(seat.termEnd, "MMM yyyy") : null;
  return from && to ? `${from} to ${to}` : from ? `Since ${from}` : `Until ${to}`;
}

function StandingCard({ seat }: { seat: StandingSeat }) {
  const when = term(seat);
  return (
    <article className="flex items-center gap-3.5 card bg-surface p-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-bg text-primary-text">
        <Star className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-[15px]">{seat.title}</h3>
          <Badge color={seat.kind === "branch" ? "indigo" : seat.kind === "chapter" ? "purple" : "cyan"} size="xs">
            {seat.kind === "branch" ? "SB ExCom" : seat.kind === "chapter" ? "Chapter ExCom" : "Standing team"}
          </Badge>
        </div>
        <p className="mt-0.5 truncate text-[12.5px] text-ink-muted">
          {seat.kind === "chapter" ? chapterShort(seat.where) : seat.where}
          {when ? ` · ${when}` : ""}
        </p>
      </div>
    </article>
  );
}

/** One event on the record. Past events also carry the feedback: asked for, waiting, or verified. */
export function EngagementCard({ e, base, owner = true, letter = null }: { e: Engagement; base: string; owner?: boolean; letter?: LetterChip | null }) {
  const { event, feedback } = e;
  const done = event.status === "completed" || event.status === "reported";
  const verified = feedback?.status === "verified";
  return (
    <article className="flex flex-col gap-3 card bg-surface p-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <Link href={`${base}/events/${event.id}`} className="min-w-0 text-[15px] font-semibold leading-snug hover:text-primary-text">
            <span className="line-clamp-2">{event.title}</span>
          </Link>
          <Badge color={done ? "mint" : EVENT_STATUS_COLORS[event.status]} size="xs" className="mt-0.5 shrink-0">
            {done ? "Completed" : EVENT_STATUS_LABELS[event.status]}
          </Badge>
        </div>
        <p className="mt-0.5 truncate text-[12.5px] text-ink-muted">{e.chapterNames.length ? e.chapterNames.map(chapterShort).join("×") : "Student Branch event"}</p>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-3.5" />
          {event.startsAt ? formatDate(event.startsAt) : "Date to be decided"}
        </span>
        {event.isOnline || event.venue ? (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            {event.isOnline ? <Video className="size-3.5 shrink-0" /> : <MapPin className="size-3.5 shrink-0" />}
            <span className="truncate">{event.isOnline ? "Online" : event.venue}</span>
          </span>
        ) : null}
        {verified ? (
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5" />
            {pluralize(feedback.hours, "hour")}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Badge color="sky" size="xs">
          {e.role}
        </Badge>
        {e.teams.map((t) => (
          <Badge key={t} color="purple" size="xs">
            {t}
          </Badge>
        ))}
        <Badge color={EVENT_TYPE_COLORS[event.type]} size="xs" outline>
          {EVENT_TYPE_LABELS[event.type]}
        </Badge>
      </div>

      {verified ? (
        <div className="rounded-xl bg-raised/70 p-3">
          <p className="kicker">Impact</p>
          <p className="mt-1 whitespace-pre-line text-[13px] text-ink-secondary">{feedback.impactStatement}</p>
          {feedback.skills.length ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {feedback.skills.map((s) => (
                <Badge key={s} color="cyan" size="xs">
                  {s}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {verified && feedback.excomComment ? (
        <blockquote className="border-l-2 border-line-strong pl-3 text-[13px] italic text-ink-secondary">
          “{feedback.excomComment}”
          <footer className="mt-1 text-[12px] not-italic text-ink-muted">{e.chapterNames.length ? `${chapterShort(e.chapterNames[0])} ExCom` : "SB ExCom"}</footer>
        </blockquote>
      ) : null}

      {owner && done && !feedback ? (
        <Notice
          tone="warning"
          icon={<ClipboardList />}
          title="This event is complete"
          action={
            <ButtonLink href={`${base}/volunteer/feedback/${event.id}`} size="sm" variant="secondary">
              Share feedback
            </ButtonLink>
          }
        >
          Tell the ExCom what you did to add it to your record.
        </Notice>
      ) : null}

      {owner && feedback?.status === "submitted" ? (
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12.5px] text-ink-muted">
          <Check className="size-3.5 text-success" />
          Feedback sent, waiting for the ExCom to verify.
          <Link href={`${base}/volunteer/feedback/${event.id}`} className="font-medium text-primary-text hover:underline">
            Edit
          </Link>
        </p>
      ) : null}

      {owner && done ? <LetterActions eventId={event.id} eventTitle={event.title} letter={letter} /> : null}
    </article>
  );
}

/** The record in order: seats held all year, then the OCs in progress, then what is finished. */
export function EngagementTimeline({ record, letters = [], base, owner = true, registryHref }: { record: VolunteerRecord; letters?: AppreciationLetter[]; base: string; owner?: boolean; registryHref?: string }) {
  const { standing, active, past } = record;
  if (!standing.length && !active.length && !past.length) {
    return (
      <Card>
        <EmptyState
          icon={<History />}
          title="No volunteering yet"
          description={owner ? "Join an event to start your history. Once it is over, you can ask for an appreciation letter." : "Nothing on this record yet."}
          action={
            registryHref ? (
              <ButtonLink href={registryHref} variant="secondary" size="sm">
                See open events
              </ButtonLink>
            ) : undefined
          }
        />
      </Card>
    );
  }
  const dot = <span aria-hidden className="absolute -left-[29px] top-1 size-2.5 rounded-full bg-primary ring-4 ring-canvas" />;
  return (
    <div className="ml-1 space-y-7 border-l border-line-strong pl-6">
      {standing.length ? (
        <section className="relative">
          {dot}
          <SectionTitle icon={<Star />} count={standing.length}>
            Committee and teams
          </SectionTitle>
          <div className="space-y-2.5">
            {standing.map((s) => (
              <StandingCard key={s.id} seat={s} />
            ))}
          </div>
        </section>
      ) : null}
      {active.length ? (
        <section className="relative">
          {dot}
          <SectionTitle icon={<CalendarRange />} count={active.length}>
            Current events
          </SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {active.map((e) => (
              <EngagementCard key={e.event.id} e={e} base={base} owner={owner} />
            ))}
          </div>
        </section>
      ) : null}
      {past.length ? (
        <section className="relative">
          {dot}
          <SectionTitle icon={<History />} count={past.length}>
            History
          </SectionTitle>
          {owner ? <p className="-mt-1 mb-3 text-[12.5px] text-ink-muted">Ask for an appreciation letter on any event you finished.</p> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            {past.map((e) => (
              <EngagementCard key={e.event.id} e={e} base={base} owner={owner} letter={owner ? letterCovering(letters, e.event.id) : null} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 py-2.5 text-[13.5px]">
      <span className="shrink-0 text-ink-muted [&_svg]:size-4">{icon}</span>
      <span className="text-ink-secondary">{label}</span>
      <span className="ml-auto font-semibold tabular-nums">{value}</span>
    </div>
  );
}

/** The numbers and tags that add up from verified feedback. */
export function Insights({ user, record, className }: { user: Pick<User, "verifiedAt" | "memberStatus">; record: VolunteerRecord; className?: string }) {
  const { insights, awards, joinedAt } = record;
  return (
    <div className={cn("space-y-4", className)}>
      <Card>
        <div className="px-5 pb-1 pt-4">
          <h2 className="kicker">Insights</h2>
        </div>
        <CardContent className="divide-y divide-line pt-0">
          <Stat
            icon={<BadgeCheck />}
            label="Membership"
            value={
              <Badge color={user.verifiedAt ? MEMBERSHIP_STATUS_COLORS[user.memberStatus] : "zinc"} size="xs">
                {user.verifiedAt ? MEMBERSHIP_STATUS_LABELS[user.memberStatus] : "Not verified"}
              </Badge>
            }
          />
          <Stat icon={<CalendarDays />} label="Joined SB" value={joinedAt ? formatDate(joinedAt) : "—"} />
          <Stat
            icon={<Clock />}
            label="Total hours"
            value={
              <>
                {pluralize(insights.totalHours, "hour")}
                {insights.pendingHours ? <span className="ml-1.5 text-[12px] font-normal text-ink-muted">+{insights.pendingHours} to verify</span> : null}
              </>
            }
          />
          <Stat icon={<AwardIcon />} label="Awards" value={awards.length} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Skills" icon={<Sparkles />} description="Earned from post-event feedback" />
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
            <p className="text-[13px] text-ink-secondary">Skills appear here once the ExCom verifies your event feedback.</p>
          )}
        </CardContent>
      </Card>

      {awards.length ? (
        <Card>
          <CardHeader title="Recognitions" icon={<AwardIcon />} />
          <CardContent className="space-y-2 pb-4 pt-0">
            {awards.map((a) => (
              <div key={a.id} className="rounded-xl bg-warning-soft px-3 py-2">
                <p className="text-[13.5px] font-medium">{a.title}</p>
                <p className="text-[12.5px] text-ink-muted">{awardPeriod(a.periodMonth, a.periodYear)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
