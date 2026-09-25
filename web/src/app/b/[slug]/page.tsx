import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, ClipboardList, Layers, MapPin, ShieldCheck, Sparkles, Users, Video } from "lucide-react";
import { recentActivity } from "@/data/activity";
import { branchStats } from "@/data/branches";
import { listEvents, upcomingEvents } from "@/data/events";
import { branchOptions } from "@/data/options";
import { listTasks } from "@/data/tasks";
import { listTeams } from "@/data/teams";
import { Avatar } from "@/components/ui/avatar";
import { Badge, chipClass } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/page-header";
import { TaskCard } from "@/components/features/task-card";
import { getBranchContext } from "@/lib/branch-context";
import { EVENT_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_TYPE_LABELS, ROLE_LABELS, type ChipColor } from "@/lib/constants";
import { canEditTask, isTeamMember } from "@/lib/permissions";
import { chapterShort, cn, formatDate, formatRelative, fullName, pluralize } from "@/lib/utils";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default async function BranchDashboard({ params, searchParams }: PageProps<"/b/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const { branch, user, base } = ctx;
  const welcome = sp.welcome === "1";

  const [stats, upcoming, proposed, myTasks, activity, options, teams] = await Promise.all([
    ctx.isManager ? branchStats(branch.id) : null,
    upcomingEvents(branch.id, 4),
    ctx.isManager ? listEvents(branch.id, { status: "proposed" }) : Promise.resolve([]),
    listTasks(branch.id, { status: "open", assigneeId: user.id }),
    recentActivity(branch.id, 7),
    branchOptions(branch.id),
    listTeams(branch.id),
  ]);
  const myTeams = teams.filter((t) => isTeamMember(user, t.team.id));
  const position = user.roles.find((r) => r.scopeType === "branch" && r.scopeId === branch.id && r.positionTitle)?.positionTitle;
  const roleLine = position ?? (ctx.role && ctx.role !== "owner" ? ROLE_LABELS[ctx.role] : "Platform admin");
  const paidPct = stats && stats.roster.total ? Math.round((stats.roster.paid / stats.roster.total) * 100) : 0;

  return (
    <>
      {welcome ? (
        <div className="mb-6 flex items-start gap-3 rounded-[var(--radius-card)] border border-primary-ring bg-primary-soft px-4 py-3 animate-fade-up">
          <Sparkles className="mt-0.5 size-5 text-primary" />
          <div className="text-sm">
            <div className="font-semibold text-primary-text">Welcome to {branch.name}.</div>
            <div className="mt-0.5 text-ink-secondary">
              {user.verifiedAt ? "You are verified as an IEEE member." : "Add your IEEE member number on your profile to get verified."}{" "}
              <Link href="/profile" className="font-semibold text-primary-text hover:underline">
                Finish your profile
              </Link>
              .
            </div>
          </div>
        </div>
      ) : null}

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 animate-fade-up">
        <div className="flex items-center gap-4">
          <Avatar user={user} size="md" />
          <div>
            <div className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-primary-text">{formatDate(new Date(), "EEEE, d MMMM")}</div>
            <h1 className="mt-0.5">
              {greeting()}, {user.firstName}
            </h1>
            <p className="mt-0.5 text-[12.5px] text-ink-secondary">
              {roleLine} · {branch.name}
            </p>
          </div>
        </div>
        {ctx.canContribute ? (
          <ButtonLink href={`${base}/events/new`} variant="gradient" pill>
            <CalendarDays /> Propose an event
          </ButtonLink>
        ) : null}
      </div>

      {stats ? (
        <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="IEEE members" value={stats.roster.total} hint={`${paidPct}% paid · ${stats.roster.unpaid} unpaid`} icon={<ShieldCheck />} tone="primary" href={`${base}/members?tab=registry`} className="stagger-0" />
          <StatCard label="People signed up" value={stats.accounts.total} hint={`${stats.accounts.verified} verified`} icon={<Users />} tone="cyan" href={`${base}/members`} className="stagger-1" />
          <StatCard label="Upcoming events" value={stats.upcomingEvents} hint={stats.proposedEvents ? `${stats.proposedEvents} waiting for approval` : "Nothing waiting for approval"} icon={<CalendarDays />} tone="accent" href={`${base}/events`} className="stagger-2" />
          <StatCard label="Open tasks" value={stats.openTasks} hint={`${stats.chapters} chapters active`} icon={<ClipboardList />} tone={stats.openTasks ? "warning" : "success"} href={`${base}/board`} className="stagger-3" />
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {proposed.length ? (
            <Card className="border-accent-bg animate-fade-up">
              <CardHeader title="Waiting for your approval" description="Proposals from members. Open one to approve, adjust or cancel it." icon={<Sparkles />} />
              <CardContent className="space-y-2 pt-0">
                {proposed.map(({ event, lead }) => (
                  <Link key={event.id} href={`${base}/events/${event.id}`} className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 transition-colors hover:bg-hover">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{event.title}</div>
                      <div className="text-xs text-ink-muted">
                        {EVENT_TYPE_LABELS[event.type]}
                        {lead ? ` · proposed by ${fullName(lead)}` : ""}
                      </div>
                    </div>
                    <Badge color="amber" dot>
                      Proposed
                    </Badge>
                    <ArrowRight className="size-4 text-ink-muted" />
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}

          <Card className="animate-fade-up stagger-1">
            <CardHeader
              title="Coming up"
              description="Approved events on the calendar."
              actions={
                <ButtonLink href={`${base}/events`} variant="ghost" size="sm">
                  All events <ArrowRight />
                </ButtonLink>
              }
            />
            <CardContent className="pt-0">
              {upcoming.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {upcoming.map(({ event, lead, chapterName }) => (
                    <Link key={event.id} href={`${base}/events/${event.id}`} className="card-hover flex gap-3 rounded-xl border border-line bg-surface p-3.5">
                      <div className={cn("flex w-12 shrink-0 flex-col items-center rounded-xl py-1.5", event.status === "scheduled" ? "brand-gradient-cool text-white" : "bg-primary-bg text-primary-text")}>
                        <span className="text-[10px] font-bold uppercase leading-none">{event.startsAt ? formatDate(event.startsAt, "MMM") : "TBD"}</span>
                        <span className="font-display text-lg font-bold leading-tight">{event.startsAt ? formatDate(event.startsAt, "d") : "–"}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{event.title}</div>
                        <div className="mt-0.5 truncate text-xs text-ink-muted">
                          {EVENT_TYPE_LABELS[event.type]}
                          {chapterName ? ` · ${chapterShort(chapterName)}` : ""}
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
                <p className="py-4 text-sm text-ink-secondary">Nothing on the calendar yet. {ctx.canContribute ? "Propose the next one." : ""}</p>
              )}
            </CardContent>
          </Card>

          <Card className="animate-fade-up stagger-2">
            <CardHeader title="Recent activity" />
            <CardContent className="space-y-3 pt-0">
              {activity.length ? (
                activity.map(({ activity: a, actor }) => (
                  <div key={a.id} className="flex items-start gap-3 text-sm">
                    {actor ? <Avatar user={actor} size="xs" className="mt-0.5" /> : <span className="mt-0.5 size-6 rounded-full bg-hover" />}
                    <div className="min-w-0 flex-1">
                      <span className="text-ink">{a.summary}</span>
                      <span className="ml-2 text-xs text-ink-muted">{formatRelative(a.createdAt)}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-ink-secondary">No activity yet.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="animate-fade-up stagger-1">
            <CardHeader
              title="My tasks"
              description={myTasks.length ? pluralize(myTasks.length, "open task") : "You are all caught up"}
              actions={
                <ButtonLink href={`${base}/board?mine=1`} variant="ghost" size="sm">
                  Board
                </ButtonLink>
              }
            />
            <CardContent className="space-y-2 pt-0">
              {myTasks.length ? (
                myTasks.slice(0, 5).map((row) => <TaskCard key={row.task.id} row={row} branchId={branch.id} options={options} canEdit={canEditTask(user, row.task, row.eventLeadId)} showStatus />)
              ) : (
                <div className="flex flex-col items-center py-6 text-center">
                  <CheckCircle2 className="size-8 text-success" />
                  <p className="mt-2 text-sm text-ink-secondary">Nothing assigned to you right now.</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="animate-fade-up stagger-2">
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
                  <Link key={t.team.id} href={`${base}/teams/${t.team.id}`} className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-2.5 transition-colors hover:bg-hover">
                    <span className={cn("flex size-8 items-center justify-center rounded-lg", chipClass(t.team.color as ChipColor))}>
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
              ) : (
                <p className="py-2 text-sm text-ink-secondary">You are not on a team yet. Ask a lead to add you, or volunteer for an event.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

export const metadata = { title: "Home" };
