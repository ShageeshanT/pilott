import Link from "next/link";
import { ArrowRight, Award, CalendarCheck, ClipboardList, Clock, FileText, HeartHandshake, MapPin, MessageSquareText, Sparkles, Trophy, UserPlus, Video, type LucideIcon } from "lucide-react";
import { branchStats } from "@/data/branches";
import { homeBanners } from "@/data/banners";
import { homeEventCards } from "@/data/events";
import { openNominationCount } from "@/data/nominations";
import { branchOptions } from "@/data/options";
import { askingBack } from "@/data/rejoin";
import { activeEventsByPerson, hoursOf } from "@/data/stats";
import { listTasks } from "@/data/tasks";
import { getFeedbackToVerify, getJoinRequests, getRegistry, getVolunteerRecord, listMyLetters, openLetterCount } from "@/data/volunteering";
import { Art, EVENT_ART } from "@/components/ui/art";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Organisers } from "@/components/ui/chapter-logo";
import { DateTile } from "@/components/ui/date-tile";
import { EmptyState, PageHeader, Section } from "@/components/ui/page-header";
import { ApproveEventButton } from "@/components/features/approve-event-button";
import { BannerDialog } from "@/components/features/home/banner-dialog";
import { Banners } from "@/components/features/home/banners";
import { ProposeTile } from "@/components/features/home/propose-tile";
import { ActionTile, HeroTile } from "@/components/features/home/tiles";
import { QuickEventDialog } from "@/components/features/quick-event-dialog";
import { ReportEventDialog } from "@/components/features/report-event-dialog";
import { TaskCard } from "@/components/features/task-card";
import { getBranchContext } from "@/lib/branch-context";
import { EVENT_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_TYPE_LABELS } from "@/lib/constants";
import { canApproveEvent, canEditTask, canManageEvent } from "@/lib/permissions";
import { sriLankaNow } from "@/lib/time";
import { formatDate, fullName, pluralize } from "@/lib/utils";
import { currentYear } from "@/lib/year";

export const metadata = { title: "Home" };

function greeting() {
  const h = sriLankaNow().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/** One line in "Needs you": something that waits for this person, and the way to it. */
type Todo = { key: string; icon: LucideIcon; text: string; hint?: string; href: string; action?: React.ReactNode };
const SHOWN = 6;

export default async function BranchHome({ params }: PageProps<"/b/[slug]">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  const { branch, user, base } = ctx;

  // The branch account is the branch itself, so it has no volunteering record. Skip that work for it.
  const personal = !user.isOwner;
  const [stats, cards, myTasks, record, registry, hours, activeNow, joinRequests, toVerify, myLetters, openLetters, nominations, askingToReturn] = await Promise.all([
    ctx.isManager ? branchStats(branch.id) : null,
    homeEventCards(branch.id),
    listTasks(branch.id, { status: "open", assigneeId: user.id }),
    personal ? getVolunteerRecord(user.id, branch.id) : null,
    personal ? getRegistry(branch.id, user.id) : null,
    personal ? hoursOf(user.id, branch.id, currentYear(branch.yearStartMonth)) : null,
    personal ? activeEventsByPerson(branch.id, user.id) : null,
    getJoinRequests(branch.id, user),
    getFeedbackToVerify(branch.id, user),
    personal ? listMyLetters(branch.id, user.id) : [],
    ctx.isAdmin ? openLetterCount(branch.id) : 0,
    ctx.isAdmin ? openNominationCount(branch.id) : 0,
    ctx.isAdmin ? askingBack(branch.id) : [],
  ]);
  const [{ banners, choices }, options] = await Promise.all([
    homeBanners(branch.id, user, registry, { count: activeNow?.get(user.id)?.size ?? 0, max: branch.maxActiveEvents }),
    // Task dialogs need the people and team lists. Skip that read when there is nothing to edit.
    myTasks.length ? branchOptions(branch.id) : null,
  ]);

  const todo: Todo[] = [];
  for (const i of registry?.invites ?? []) {
    todo.push({ key: `i${i.event.id}`, icon: UserPlus, text: `You're invited: ${i.event.title}`, hint: `Join as ${i.seat.role}`, href: `${base}/events/${i.event.id}#volunteers` });
  }
  for (const e of record?.feedbackDue ?? []) {
    todo.push({ key: `f${e.event.id}`, icon: MessageSquareText, text: `How did it go? ${e.event.title}`, hint: "Write down your hours so they count", href: `${base}/volunteer/feedback/${e.event.id}` });
  }
  for (const l of myLetters) {
    if (l.status === "ready") todo.push({ key: `l${l.id}`, icon: Award, text: `Your letter is ready: ${l.eventTitle ?? "several events"}`, hint: "Open the PDF", href: `/api/service-letter/${l.id}` });
  }
  for (const { event, lead, chapterIds } of cards.proposed) {
    if (!canApproveEvent(user, { branchId: event.branchId, chapterId: event.chapterId, chapterIds })) continue;
    todo.push({
      key: `p${event.id}`,
      icon: Sparkles,
      text: `Approve ${event.title}?`,
      hint: lead ? `Proposed by ${fullName(lead)}` : EVENT_TYPE_LABELS[event.type],
      href: `${base}/events/${event.id}`,
      action: <ApproveEventButton eventId={event.id} size="sm" />,
    });
  }
  if (joinRequests.length) {
    todo.push({ key: "join", icon: HeartHandshake, text: `${pluralize(joinRequests.length, "volunteer")} asked to join your events`, hint: "Accept or decline", href: `${base}/registry` });
  }
  if (toVerify.length) {
    todo.push({ key: "hours", icon: Clock, text: `${pluralize(toVerify.length, "person", "people")} waiting for you to check their hours`, hint: [...new Set(toVerify.map((v) => v.event.title))].slice(0, 2).join(", "), href: `${base}/hours` });
  }
  if (askingToReturn.length) {
    todo.push({ key: "back", icon: UserPlus, text: askingToReturn.length === 1 ? `${fullName(askingToReturn[0].user)} wants to come back` : `${askingToReturn.length} people want to come back`, hint: "An officer removed them before", href: `${base}/members` });
  }
  if (nominations) {
    todo.push({ key: "nominations", icon: Trophy, text: `${pluralize(nominations, "award nomination")} to decide`, hint: "Give the award or set it aside", href: `${base}/awards?tab=nominations` });
  }
  if (openLetters) {
    todo.push({ key: "letters", icon: FileText, text: `${pluralize(openLetters, "letter")} to prepare`, hint: "Volunteers are waiting for them", href: `${base}/service-letters` });
  }
  const toReport = cards.completed.filter((row) => canManageEvent(user, { ...row.event, chapterIds: row.chapterIds }));
  if (toReport.length > 3) {
    // One line for all of them, so a long list does not push everything else out of sight.
    todo.push({ key: "reports", icon: ClipboardList, text: `${toReport.length} past events need a report`, hint: "How many came, and what it cost", href: `${base}/events?status=past` });
  }
  for (const row of toReport.length > 3 ? [] : toReport) {
    todo.push({ key: `r${row.event.id}`, icon: ClipboardList, text: `Report on ${row.event.title}`, hint: "How many came, and what it cost", href: `${base}/events/${row.event.id}`, action: <ReportEventDialog event={row.event} size="sm" /> });
  }

  const openToJoin = registry?.available.length ?? 0;

  return (
    <>
      <PageHeader eyebrow={formatDate(new Date(), "EEEE, d MMMM")} title={`${greeting()}, ${user.firstName}`} description="What do you want to do today?" actions={ctx.isAdmin || (ctx.isManager && choices.length) ? <BannerDialog branchId={branch.id} choices={choices} admin={ctx.isAdmin} /> : null} />

      <Banners banners={banners} choices={choices} branchId={branch.id} base={base} admin={ctx.isAdmin} />

      <div className="mb-8 grid gap-3 lg:grid-cols-[1.15fr_1fr]">
        {ctx.isManager ? (
          <HeroTile
            title="Plan the next event"
            text="Start with a title. Dates, chapters and the team can come later."
            art="plane"
            action={ctx.canCreateEvent ? <QuickEventDialog branchId={branch.id} branchSlug={branch.slug} chapters={ctx.myChapters} label="New event" /> : <ButtonLink href={`${base}/events`}>See events</ButtonLink>}
          />
        ) : (
          <HeroTile
            title="Join an event"
            text={openToJoin ? `${pluralize(openToJoin, "event is", "events are")} open. Pick a role and ask to join.` : "Nothing is open right now. New events show up here first."}
            art="calendar"
            action={<ButtonLink href={`${base}/registry`}>{openToJoin ? "See open events" : "My events"}</ButtonLink>}
          />
        )}
        <div className="grid grid-cols-2 gap-3">
          {ctx.isManager ? (
            <>
              <ActionTile href={`${base}/hours`} art="clock" title="Hours" text={toVerify.length ? `${toVerify.length} to verify` : "All verified"} waiting={toVerify.length > 0} />
              <ActionTile href={`${base}/board`} art="tasks" title="Tasks" text={stats?.openTasks ? `${stats.openTasks} open` : "Hand one out"} />
              <ActionTile href={`${base}/members`} art="people" title="People" text={stats ? `${stats.accounts.total} signed up` : "Who does what"} />
              <ActionTile href={`${base}/reports`} art="chart" title="Reports" text="The year so far" />
            </>
          ) : (
            <>
              <ActionTile href={`${base}/volunteer`} art="clock" title="My hours" text={branch.hoursGoal > 0 ? `${hours ?? 0} of ${branch.hoursGoal} this year` : `${hours ?? 0} this year`} />
              {ctx.canCreateEvent ? <ProposeTile branchId={branch.id} branchSlug={branch.slug} chapters={ctx.myChapters} /> : <ActionTile href={`${base}/events`} art="plane" title="All events" text="What's coming up" />}
              <ActionTile href={`${base}/service-letter`} art="letter" title="Get a letter" text="For your events" />
              <ActionTile href={`${base}/awards?tab=nominations`} art="trophy" title="Nominate" text="Who did well?" />
            </>
          )}
        </div>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-8">
          {todo.length ? (
            <Section title="Needs you">
              <ul className="card divide-y divide-line overflow-hidden bg-surface">
                {todo.slice(0, SHOWN).map((t) => (
                  <li key={t.key} className="flex items-center gap-3 pr-3 transition-colors hover:bg-hover">
                    <Link href={t.href} className="flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2.5 pl-4">
                      <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-raised text-ink-secondary">
                        <t.icon className="size-[18px]" strokeWidth={1.75} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-[14px] font-medium leading-snug">{t.text}</span>
                        {t.hint ? <span className="mt-0.5 block truncate text-[12.5px] text-ink-muted">{t.hint}</span> : null}
                      </span>
                      {t.action ? null : <ArrowRight className="size-4 shrink-0 text-ink-muted" />}
                    </Link>
                    {t.action}
                  </li>
                ))}
              </ul>
              {todo.length > SHOWN ? <p className="mt-2 px-1 text-[13px] text-ink-muted">and {todo.length - SHOWN} more. They move up as you finish these.</p> : null}
            </Section>
          ) : null}

          <Section
            title="Coming up"
            actions={
              <ButtonLink href={`${base}/events`} variant="ghost" size="sm">
                All events <ArrowRight />
              </ButtonLink>
            }
          >
            {cards.upcoming.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {cards.upcoming.map(({ event, chapterNames }) => (
                  <Link key={event.id} href={`${base}/events/${event.id}`} className="card card-hover relative flex min-h-28 gap-3 overflow-hidden bg-surface p-3.5 pr-20">
                    <DateTile date={event.startsAt} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="line-clamp-2 text-[14.5px] font-semibold leading-snug">{event.title}</span>
                      <Organisers chapters={chapterNames} size="xs" branch={EVENT_TYPE_LABELS[event.type]} className="mt-1.5 text-[12.5px] text-ink-muted" />
                      <span className="mt-auto flex min-w-0 items-center gap-2 pt-2">
                        <Badge color={EVENT_STATUS_COLORS[event.status]} size="xs">
                          {EVENT_STATUS_LABELS[event.status]}
                        </Badge>
                        {event.venue || event.isOnline ? (
                          <span className="inline-flex min-w-0 items-center gap-1 text-[12px] text-ink-muted">
                            {event.isOnline ? <Video className="size-3.5 shrink-0" /> : <MapPin className="size-3.5 shrink-0" />}
                            <span className="truncate">{event.isOnline ? "Online" : event.venue}</span>
                          </span>
                        ) : null}
                      </span>
                    </span>
                    <Art name={EVENT_ART[event.type]} sizes="80px" className="absolute -right-2 bottom-1 size-20" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="card bg-surface">
                <EmptyState
                  className="py-7"
                  art="calendar"
                  title="Nothing on the calendar yet"
                  description={ctx.canCreateEvent ? "Someone has to start. A title is enough." : "New events show up here."}
                  action={ctx.canCreateEvent ? <QuickEventDialog branchId={branch.id} branchSlug={branch.slug} chapters={ctx.myChapters} appearance="empty" label="New event" /> : null}
                />
              </div>
            )}
          </Section>
        </div>

        <Section
          title="My tasks"
          actions={
            <ButtonLink href={`${base}/board?mine=1`} variant="ghost" size="sm">
              {myTasks.length > 4 ? `All ${myTasks.length}` : "Open board"} <ArrowRight />
            </ButtonLink>
          }
        >
          {myTasks.length && options ? (
            <div className="space-y-2">
              {myTasks.slice(0, 4).map((row) => (
                <TaskCard key={row.task.id} row={row} branchId={branch.id} options={options} canEdit={canEditTask(user, row.task, row.eventLeadId)} showStatus />
              ))}
            </div>
          ) : (
            <div className="card flex items-center gap-3 bg-surface p-4">
              <CalendarCheck className="size-5 shrink-0 text-success" />
              <p className="text-[13.5px] text-ink-secondary">No tasks for you right now.</p>
            </div>
          )}
        </Section>
      </div>
    </>
  );
}
