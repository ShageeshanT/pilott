import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, ClipboardList, HeartHandshake, Layers, MapPin, ShieldCheck, Sparkles, Users, Video } from "lucide-react";
import { recentActivity } from "@/data/activity";
import { branchStats } from "@/data/branches";
import { homeEventCards } from "@/data/events";
import { branchOptions } from "@/data/options";
import { listTasks } from "@/data/tasks";
import { listTeams } from "@/data/teams";
import { getFeedbackToVerify, getJoinRequests, getRegistry, getVolunteerRecord, listMyLetters, openLetterCount } from "@/data/volunteering";
import { Avatar } from "@/components/ui/avatar";
import { Badge, chipClass } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DateTile } from "@/components/ui/date-tile";
import { PageHeader, StatCard } from "@/components/ui/page-header";
import { ApproveEventButton } from "@/components/features/approve-event-button";
import { QuickEventDialog } from "@/components/features/quick-event-dialog";
import { ReportEventDialog } from "@/components/features/report-event-dialog";
import { TaskCard } from "@/components/features/task-card";
import { getBranchContext } from "@/lib/branch-context";
import { EVENT_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_TYPE_LABELS, type ChipColor } from "@/lib/constants";
import { canApproveEvent, canEditTask, canManageEvent, isTeamMember } from "@/lib/permissions";
import { chapterShort, cn, formatDate, formatRelative, fullName, pluralize } from "@/lib/utils";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default async function BranchDashboard({ params }: PageProps<"/b/[slug]">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  const { branch, user, base } = ctx;

  // The branch account has no personal volunteering record. Skip that work on every home open.
  const personal = !user.isOwner;
  const [stats, cards, myTasks, activity, teams, record, registry, joinRequests, toVerify, myLetters, openLetters] = await Promise.all([
    ctx.isManager ? branchStats(branch.id) : null,
    homeEventCards(branch.id),
    listTasks(branch.id, { status: "open", assigneeId: user.id }),
    ctx.isManager ? recentActivity(branch.id, 7) : Promise.resolve([]),
    user.isOwner ? Promise.resolve([]) : listTeams(branch.id),
    personal ? getVolunteerRecord(user.id, branch.id) : null,
    personal ? getRegistry(branch.id, user.id) : null,
    personal ? getJoinRequests(branch.id, user) : Promise.resolve([]),
    personal ? getFeedbackToVerify(branch.id, user) : Promise.resolve([]),
    personal ? listMyLetters(branch.id, user.id) : Promise.resolve([]),
    ctx.isAdmin ? openLetterCount(branch.id) : Promise.resolve(0),
  ]);
  const { upcoming, completed } = cards;
  const proposed = cards.proposed.filter(({ event, chapterIds }) => canApproveEvent(user, { branchId: event.branchId, chapterId: event.chapterId, chapterIds }));
  // Task dialogs need the people and team lists. Skip that read when there is nothing to edit.
  const options = myTasks.length ? await branchOptions(branch.id) : null;
  // Volunteering to-dos: the person's own first, then what the events they run are waiting on.
  const waiting: { key: string; href: string; text: string; hint?: string }[] = [];
  if (openLetters) waiting.push({ key: "letters", href: `${base}/service-letters`, text: `${pluralize(openLetters, "appreciation letter")} to prepare`, hint: "From volunteers, one per event" });
  if (registry) for (const i of registry.invites) waiting.push({ key: `i${i.event.id}`, href: `${base}/events/${i.event.id}#volunteers`, text: `Invitation: ${i.event.title}`, hint: `Join as ${i.seat.role}` });
  if (record) for (const e of record.feedbackDue) waiting.push({ key: `f${e.event.id}`, href: `${base}/volunteer/feedback/${e.event.id}`, text: `Share feedback: ${e.event.title}`, hint: "So it counts on your history" });
  for (const letter of myLetters) if (letter.status === "ready") waiting.push({ key: `l${letter.id}`, href: `/api/service-letter/${letter.id}`, text: `Letter ready: ${letter.eventTitle ?? "an event"}`, hint: "Download the PDF" });
  if (joinRequests.length) waiting.push({ key: "join", href: `${base}/registry`, text: `${pluralize(joinRequests.length, "volunteer")} asked to join your events`, hint: "Accept or decline in Open events" });
  for (const v of toVerify.slice(0, 4)) waiting.push({ key: `v${v.feedback.id}`, href: `${base}/events/${v.event.id}#feedback`, text: `Verify ${fullName(v.person)}'s feedback`, hint: v.event.title });
  const toReport = completed.filter((row) => canManageEvent(user, { ...row.event, chapterIds: row.chapterIds }));
  const myTeams = teams.filter((t) => isTeamMember(user, t.team.id));
  const paidPct = stats && stats.roster.total ? Math.round((stats.roster.paid / stats.roster.total) * 100) : 0;

  return (
    <>
      <PageHeader
        eyebrow={formatDate(new Date(), "EEEE, d MMMM")}
        title={
          <>
            {greeting()}, <span className="brand-text">{user.firstName}</span>
          </>
        }
        actions={ctx.canCreateEvent ? <QuickEventDialog branchId={branch.id} branchSlug={branch.slug} appearance="header" /> : null}
      />

      {stats ? (
        <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard label="IEEE members" value={stats.roster.total} hint={`${paidPct}% paid · ${stats.roster.unpaid} unpaid`} icon={<ShieldCheck />} tone="primary" href={`${base}/members?tab=registry`} />
          <StatCard label="People signed up" value={stats.accounts.total} hint={`${stats.accounts.verified} verified`} icon={<Users />} tone="cyan" href={`${base}/members`} />
          <StatCard label="Upcoming events" value={stats.upcomingEvents} hint={stats.proposedEvents ? `${stats.proposedEvents} to approve` : undefined} icon={<CalendarDays />} tone="accent" href={`${base}/events`} />
          <StatCard label="Open tasks" value={stats.openTasks}  icon={<ClipboardList />} tone={stats.openTasks ? "warning" : "success"} href={`${base}/board`} />
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {waiting.length ? (
            <Card>
              <CardHeader title="Volunteering" icon={<HeartHandshake />} />
              <CardContent className="space-y-2 pt-0">
                {waiting.map((w) => (
                  <Link key={w.key} href={w.href} className="flex items-center gap-3 rounded-2xl bg-raised/70 px-4 py-3 transition-colors duration-200 hover:bg-line-strong/60">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{w.text}</span>
                      {w.hint ? <span className="block truncate text-xs text-ink-muted">{w.hint}</span> : null}
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-ink-muted" />
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {proposed.length ? (
            <Card className="border-accent/35">
              <CardHeader title="To approve" icon={<Sparkles />} />
              <CardContent className="space-y-2 pt-0">
                {proposed.map(({ event, lead, chapterIds }) => {
                  const approvable = canApproveEvent(user, { branchId: event.branchId, chapterId: event.chapterId, chapterIds });
                  return (
                    <div key={event.id} className="flex items-center gap-3 rounded-2xl bg-raised/70 px-4 py-3">
                      <Link href={`${base}/events/${event.id}`} className="min-w-0 flex-1 hover:text-primary-text">
                        <div className="truncate text-sm font-semibold">{event.title}</div>
                        <div className="text-xs text-ink-muted">
                          {EVENT_TYPE_LABELS[event.type]}
                          {lead ? ` · proposed by ${fullName(lead)}` : ""}
                        </div>
                      </Link>
                      {approvable ? <ApproveEventButton eventId={event.id} size="sm" /> : <ArrowRight className="size-4 text-ink-muted" />}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ) : null}

          {toReport.length ? (
            <Card>
              <CardHeader title="Needs a report" icon={<ClipboardList />} />
              <CardContent className="space-y-2 pt-0">
                {toReport.slice(0, 4).map(({ event }) => (
                  <div key={event.id} className="flex items-center gap-3 rounded-2xl bg-raised/70 px-4 py-3">
                    <Link href={`${base}/events/${event.id}`} className="min-w-0 flex-1 truncate text-sm font-semibold hover:text-primary-text">
                      {event.title}
                    </Link>
                    <ReportEventDialog event={event} size="sm" />
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader
              title="Coming up"
              actions={
                <ButtonLink href={`${base}/events`} variant="ghost" size="sm">
                  All events <ArrowRight />
                </ButtonLink>
              }
            />
            <CardContent className="pt-0">
              {upcoming.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {upcoming.map(({ event, lead, chapterNames }) => (
                    <Link key={event.id} href={`${base}/events/${event.id}`} className="card-hover flex gap-3 rounded-2xl bg-raised/70 p-3.5">
                      <DateTile date={event.startsAt} tone={event.status === "proposed" ? "warm" : "hot"} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{event.title}</div>
                        <div className="mt-0.5 truncate text-xs text-ink-muted">
                          {EVENT_TYPE_LABELS[event.type]}
                          {chapterNames.length ? ` · ${chapterNames.map(chapterShort).join("×")}` : ""}
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <Badge color={EVENT_STATUS_COLORS[event.status]} size="xs">
                            {EVENT_STATUS_LABELS[event.status]}
                          </Badge>
                          {event.venue || event.isOnline ? (
                            <span className="inline-flex min-w-0 items-center gap-1 truncate text-[11px] text-ink-muted">
                              {event.isOnline ? <Video className="size-3" /> : <MapPin className="size-3" />}
                              <span className="truncate">{event.isOnline ? "Online" : event.venue}</span>
                            </span>
                          ) : null}
                          {lead ? <Avatar user={lead} size="xs" className="ml-auto" /> : null}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="py-3 text-[13px] text-ink-secondary">Nothing on the calendar yet.</p>
              )}
            </CardContent>
          </Card>

          {activity.length ? (
          <Card>
            <CardHeader title="Recent activity" />
            <CardContent className="space-y-2.5 pt-0">
              {activity.length ? (
                activity.map(({ activity: a, actor }) => (
                  <div key={a.id} className="flex items-start gap-3 text-[13px]">
                    {actor ? <Avatar user={actor} size="xs" className="mt-0.5" /> : <span className="mt-0.5 size-6 rounded-full bg-hover" />}
                    <div className="min-w-0 flex-1">
                      <span className="text-ink-secondary">{a.summary}</span>
                      <span className="ml-2 whitespace-nowrap text-[12px] text-ink-muted">{formatRelative(a.createdAt)}</span>
                    </div>
                  </div>
                ))
              ) : null}
            </CardContent>
          </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          {record && (record.active.length || record.past.length) ? (
            <Card>
              <CardHeader
                title="Your history"
                actions={
                  <ButtonLink href={`${base}/volunteer`} variant="ghost" size="sm">
                    All
                  </ButtonLink>
                }
              />
              <CardContent className="space-y-2 pt-0">
                {[...record.active, ...record.past].slice(0, 4).map((e) => {
                  const done = e.event.status === "completed" || e.event.status === "reported";
                  return (
                    <Link key={e.event.id} href={`${base}/events/${e.event.id}`} className="flex items-center gap-3 rounded-2xl bg-raised/70 px-3.5 py-2.5 transition-colors duration-200 hover:bg-line-strong/60">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{e.event.title}</span>
                        <span className="block truncate text-xs text-ink-muted">{e.role}</span>
                      </span>
                      <Badge color={done ? "mint" : EVENT_STATUS_COLORS[e.event.status]} size="xs">
                        {done ? "Done" : EVENT_STATUS_LABELS[e.event.status]}
                      </Badge>
                    </Link>
                  );
                })}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader
              title="My tasks"
              description={myTasks.length ? pluralize(myTasks.length, "open task") : undefined}
              actions={
                <ButtonLink href={`${base}/board?mine=1`} variant="ghost" size="sm">
                  Board
                </ButtonLink>
              }
            />
            <CardContent className="space-y-2 pt-0">
              {myTasks.length && options ? (
                myTasks.slice(0, 5).map((row) => <TaskCard key={row.task.id} row={row} branchId={branch.id} options={options} canEdit={canEditTask(user, row.task, row.eventLeadId)} showStatus />)
              ) : (
                <p className="flex items-center gap-2 py-3 text-[13px] text-ink-secondary">
                  <CheckCircle2 className="size-4 text-success" /> All caught up
                </p>
              )}
            </CardContent>
          </Card>

          {myTeams.length ? (
          <Card>
            <CardHeader
              title="My teams"
              actions={
                <ButtonLink href={`${base}/teams`} variant="ghost" size="sm">
                  All teams
                </ButtonLink>
              }
            />
            <CardContent className="space-y-2 pt-0">
              {myTeams.length ? (
                myTeams.map((t) => (
                  <Link key={t.team.id} href={`${base}/teams/${t.team.id}`} className="flex items-center gap-3 rounded-2xl bg-raised/70 px-3.5 py-2.5 transition-colors duration-200 hover:bg-line-strong/60">
                    <span className={cn("flex size-8 items-center justify-center rounded-[var(--radius-control)]", chipClass(t.team.color as ChipColor))}>
                      <Layers className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{t.team.name}</span>
                      <span className="block text-xs text-ink-muted">
                        {pluralize(t.members.length, "member")}
                        {t.openTasks ? ` · ${pluralize(t.openTasks, "open task")}` : ""}
                      </span>
                    </span>
                  </Link>
                ))
              ) : null}
            </CardContent>
          </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

export const metadata = { title: "Home" };
