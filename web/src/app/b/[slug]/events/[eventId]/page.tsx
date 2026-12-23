import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, Banknote, CalendarClock, CalendarDays, ClipboardCheck, Clock, HandHeart, Images, Lock, MapPin, Pencil, Plus, Trash2, UserPlus, Users, UsersRound, Video } from "lucide-react";
import { deleteEvent } from "@/actions/events";
import { bannerOf, choiceOf } from "@/data/banners";
import { getBranchBySlug } from "@/data/branches";
import { listBranchChapters } from "@/data/chapters";
import { getEvent } from "@/data/events";
import { branchOptions } from "@/data/options";
import { activeEventsByPerson } from "@/data/stats";
import { listTasks } from "@/data/tasks";
import { getEventFeedback, getEventVolunteers, getMyFeedback } from "@/data/volunteering";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Badge, chipClass } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { ChapterMark, Organisers } from "@/components/ui/chapter-logo";
import { LinkedText } from "@/components/ui/linked-text";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { PageHeader, Section } from "@/components/ui/page-header";
import { AppointDialog } from "@/components/features/appoint-dialog";
import { Board } from "@/components/features/board";
import { EventForm } from "@/components/features/event-form";
import { CloseoutCard } from "@/components/features/events/closeout-card";
import { PlacesList } from "@/components/features/events/event-facts";
import { EventStatusBar } from "@/components/features/event-status-bar";
import { BannerDialog } from "@/components/features/home/banner-dialog";
import { ReportEventDialog } from "@/components/features/report-event-dialog";
import { RemoveRoleButton } from "@/components/features/role-buttons";
import { TaskDialog } from "@/components/features/task-dialog";
import { TeamDialog } from "@/components/features/team-dialogs";
import type { InvitePerson } from "@/components/features/volunteer/event-dialogs";
import { FeedbackCard, SeatNotice, VolunteersCard, type Participant } from "@/components/features/volunteer/event-volunteers";
import { WaitingCard } from "@/components/features/volunteer/waiting-card";
import { getDb } from "@/db/client";
import { getBranchContext } from "@/lib/branch-context";
import { chairsByName } from "@/lib/chair-names";
import { DONE_EVENT_STATUSES, EVENT_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_TYPE_COLORS, EVENT_TYPE_LABELS, OPEN_EVENT_STATUSES, type ChipColor } from "@/lib/constants";
import { eventTiming, joinDeadline, noDate, placesOf, placeTotals, whyNotJoin } from "@/lib/event-places";
import { getCurrentUser } from "@/lib/auth";
import { waitingOnEvent } from "@/lib/past-volunteering";
import { branchIdsOf, canApproveEvent, canEditTask, canManageBranch, canManageEvent, isEventExcom, isMoneyTeam, isTeamMember } from "@/lib/permissions";
import { chapterShort, cn, formatDateTime, formatDay, formatWhen, fullName, pluralize } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/b/[slug]/events/[eventId]">) {
  const { slug, eventId } = await params;
  const branch = await getBranchBySlug(slug);
  // The tab's title goes out with every answer, also with the one that sends an outsider away.
  const me = await getCurrentUser();
  if (!branch || !me || !(me.isOwner || branchIdsOf(me).includes(branch.id))) return { title: "Event" };
  const data = await getEvent(branch.id, eventId);
  return { title: data?.event.title ?? "Event" };
}

function money(v: string | null) {
  if (!v) return "Not given";
  return `LKR ${Number(v).toLocaleString("en-LK", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export default async function EventPage({ params, searchParams }: PageProps<"/b/[slug]/events/[eventId]">) {
  const { slug, eventId } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const { branch, base, user } = ctx;
  const data = await getEvent(branch.id, eventId);
  if (!data) notFound();
  const { event, lead, closedBy, chapters: organisers, committee, teams } = data;
  const namedChairs = chairsByName(event.chairNames, lead);
  const scope = { ...event, chapterIds: organisers.map((c) => c.id) };
  const runsIt = canManageEvent(user, scope);
  const canApprove = canApproveEvent(user, scope);
  // Closing makes the event final, so every button that changes it goes away until it is reopened.
  const closed = !!event.closedAt;
  const canManage = runsIt && !closed;
  const editing = sp.edit === "1" && canManage;

  if (editing) {
    const [chapters, options] = await Promise.all([listBranchChapters(branch.id), branchOptions(branch.id)]);
    return (
      <>
        <PageHeader
          eyebrow={
            <Link href={`${base}/events/${event.id}`} className="inline-flex min-h-7 max-w-full items-center hover:underline touch:min-h-10">
              {event.title}
            </Link>
          }
          title="Edit event"
        />
        <EventForm
          branchId={branch.id}
          branchSlug={branch.slug}
          chapters={chapters.map((c) => ({ id: c.chapter.id, name: c.chapter.name }))}
          people={options.people}
          event={event}
          chapterIds={scope.chapterIds}
          canApprove={canApprove}
          cancelHref={`${base}/events/${event.id}`}
        />
      </>
    );
  }

  const open = OPEN_EVENT_STATUSES.includes(event.status);
  const done = DONE_EVENT_STATUSES.includes(event.status);
  const canCall = canManage && open && eventTiming(event) !== "passed";
  const [tasks, options, seatRows, myFeedback, feedbackRows, activeNow, banner, waiting] = await Promise.all([
    listTasks(branch.id, { eventId: event.id, status: "all" }),
    branchOptions(branch.id),
    getEventVolunteers(event.id),
    getMyFeedback(event.id, user.id),
    runsIt && done ? getEventFeedback(event.id) : Promise.resolve([]),
    open && !user.isOwner ? activeEventsByPerson(branch.id, user.id) : null,
    canCall ? bannerOf(event.id) : null,
    runsIt ? getDb().then((db) => waitingOnEvent(db, event.id)) : [],
  ]);
  const places = placesOf(event.rolesNeeded, seatRows.filter((r) => r.seat.status === "registered").map((r) => r.seat.role));
  const blocked = whyNotJoin(event, places, { count: activeNow?.get(user.id)?.size ?? 0, max: branch.maxActiveEvents });
  const deadline = joinDeadline(event.joinBy);
  // Everyone on the OC, once each, under their most senior seat: committee, then teams, then registry volunteers.
  const participants = new Map<string, Participant>();
  for (const s of committee) participants.set(s.user.id, { user: s.user, role: s.positionTitle ?? "Committee member" });
  for (const t of teams) {
    for (const m of t.members) if (!participants.has(m.user.id)) participants.set(m.user.id, { user: m.user, role: `${t.team.name} ${m.role === "lead" ? "lead" : "team"}` });
  }
  for (const r of seatRows) if (r.seat.status === "registered" && !participants.has(r.user.id)) participants.set(r.user.id, { user: r.user, role: r.seat.role });
  const mySeat = seatRows.find((r) => r.user.id === user.id)?.seat ?? null;
  const pending = new Set(seatRows.map((r) => r.user.id));
  const everyone: InvitePerson[] = options.people;
  const invitable = everyone.filter((p) => !participants.has(p.id) && !pending.has(p.id));
  const feedbackBy = new Set(feedbackRows.map((r) => r.user.id));
  const hours = {
    verified: feedbackRows.filter((r) => r.feedback.status === "verified").length,
    waiting: feedbackRows.filter((r) => r.feedback.status === "submitted").length,
    missing: [...participants.keys()].filter((id) => !feedbackBy.has(id)).length,
  };
  // Ratings are for the ExCom above this event and for whoever wrote them, and never about yourself.
  const maySeeRating = (about: string, by: string | null) => about !== user.id && (canApprove || by === user.id);
  const onCommittee = isEventExcom(user, event.id);
  const onATeam = teams.some((t) => isTeamMember(user, t.team.id));
  const onFinance = teams.some((t) => isMoneyTeam(t.team.name) && isTeamMember(user, t.team.id));
  const eventTreasurer = committee.some((s) => s.user.id === user.id && /treasur/i.test(s.positionTitle ?? ""));
  const showMoney = runsIt || onFinance || eventTreasurer;
  const canAddTasks = !closed && (canManage || onCommittee || onATeam || ctx.canContribute);
  const boardRows = tasks.map((r) => ({ ...r, editable: canEditTask(user, r.task, event.leadUserId) }));
  const chairSeat = committee.find((s) => s.positionTitle === "Chair");

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`${base}/events`} className="inline-flex min-h-7 max-w-full items-center hover:underline touch:min-h-10">
            Events
          </Link>
        }
        title={event.title}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {closed ? (
              <Badge color="zinc">
                <Lock /> Closed
              </Badge>
            ) : (
              <Badge color={EVENT_STATUS_COLORS[event.status]} dot>
                {EVENT_STATUS_LABELS[event.status]}
              </Badge>
            )}
            <Badge color={EVENT_TYPE_COLORS[event.type]}>{EVENT_TYPE_LABELS[event.type]}</Badge>
            {organisers.length ? (
              <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                {organisers.map((c, i) => (
                  <Fragment key={c.id}>
                    {i > 0 ? <span className="text-ink-muted">×</span> : null}
                    <Link href={`${base}/chapters/${c.slug}`} title={c.name} className="inline-flex min-h-7 items-center gap-2 underline-offset-4 hover:underline touch:min-h-10">
                      <ChapterMark name={c.name} />
                      {organisers.length > 1 ? chapterShort(c.name) : c.name}
                    </Link>
                  </Fragment>
                ))}
              </span>
            ) : (
              <Organisers chapters={[]} branch="Student Branch event" className="text-sm text-ink-muted" />
            )}
          </span>
        }
        actions={
          <>
            {canManage ? (
              <ButtonLink href={`${base}/events/${event.id}?edit=1`} variant="outline">
                <Pencil /> Edit
              </ButtonLink>
            ) : null}
            {canCall ? <BannerDialog branchId={branch.id} choices={[choiceOf(event)]} admin={ctx.isAdmin} eventId={event.id} banner={banner ?? undefined} /> : null}
            {canApprove && !closed ? (
              <ConfirmButton action={deleteEvent} payload={{ eventId: event.id, branchSlug: branch.slug }} confirm={`Delete "${event.title}" with its committee, teams and tasks?`} variant="ghost" size="icon" aria-label="Delete event" className="text-danger-dark hover:bg-danger-soft">
                <Trash2 />
              </ConfirmButton>
            ) : null}
          </>
        }
      />

      <EventStatusBar event={event} canApprove={canApprove} canManage={canManage} />

      {user.isOwner ? null : (
        <SeatNotice event={event} base={base} open={open} done={done} mySeat={mySeat} onEvent={participants.has(user.id)} myFeedback={myFeedback} places={places} blocked={blocked} />
      )}

      {runsIt && done ? <CloseoutCard event={event} hours={hours} closedBy={closedBy} canClose={canApprove} canReopen={canManageBranch(user, branch.id)} /> : null}

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Details" />
          <CardContent className="pt-0">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail icon={<CalendarDays />} label="When">
                {event.startsAt ? formatWhen(event.startsAt) : noDate(event.status)}
                {event.endsAt ? <span className="block text-xs font-normal text-ink-muted">until {formatWhen(event.endsAt)}</span> : null}
                {!event.startsAt && canManage ? (
                  <Link href={`${base}/events/${event.id}?edit=1#f-startsAt`} className="flex min-h-7 items-center text-xs text-primary-text underline-offset-4 hover:underline touch:min-h-10">
                    Add the date
                  </Link>
                ) : null}
              </Detail>
              <Detail icon={event.isOnline ? <Video /> : <MapPin />} label="Where">
                {event.isOnline ? "Online" : event.venue ? <LinkedText text={event.venue} /> : done ? "Place not added yet" : "To be decided"}
                {event.isOnline && event.venue ? <LinkedText text={event.venue} className="block text-xs font-normal text-ink-muted" /> : null}
              </Detail>
              {showMoney ? (
                <Detail icon={<Banknote />} label="Budget">
                  {money(event.budgetEstimate)} {event.budgetEstimate ? <span className="text-xs font-normal text-ink-muted">estimated</span> : null}
                  {event.budgetActual ? <span className="block text-xs font-normal text-ink-muted">{money(event.budgetActual)} actual</span> : null}
                </Detail>
              ) : null}
              <Detail icon={<Award />} label="Chair">
                {lead ? (
                  <Link href={`/u/${lead.handle ?? lead.id}`} className="inline-flex min-h-7 items-center gap-2 hover:text-primary-text touch:min-h-10">
                    <Avatar user={lead} size="xs" /> {fullName(lead)}
                  </Link>
                ) : namedChairs.length ? null : done ? (
                  "Not added yet"
                ) : (
                  "Not appointed yet"
                )}
                {namedChairs.map((name) => (
                  <span key={name} className="block break-words">
                    {name}
                  </span>
                ))}
              </Detail>
              {event.estimatedHours ? (
                <Detail icon={<Clock />} label="Time needed">
                  About {pluralize(event.estimatedHours, "hour")} each
                </Detail>
              ) : null}
              {deadline && !done && event.status !== "cancelled" ? (
                <Detail icon={<CalendarClock />} label="Last day to join">
                  {formatDay(event.joinBy, "EEE d MMM yyyy")}
                  <span className={cn("block text-xs font-normal", deadline.soon ? "text-warning-dark" : "text-ink-muted")}>{deadline.passed ? "Closed to new volunteers" : deadline.text}</span>
                </Detail>
              ) : null}
              {event.albumUrl || (canManage && done) ? (
                <Detail icon={<Images />} label="Photos">
                  {event.albumUrl ? (
                    <a href={event.albumUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-7 items-center text-primary-text underline-offset-4 hover:underline touch:min-h-10">
                      Open the album
                    </a>
                  ) : (
                    <Link href={`${base}/events/${event.id}?edit=1#f-albumUrl`} className="inline-flex min-h-7 items-center text-primary-text underline-offset-4 hover:underline touch:min-h-10">
                      Add a link to the album
                    </Link>
                  )}
                </Detail>
              ) : null}
            </dl>
            {event.description ? (
              <p className="mt-4 whitespace-pre-line text-[13.5px] leading-relaxed text-ink">
                <LinkedText text={event.description} />
              </p>
            ) : null}
            {(open || event.status === "proposed") && (places.length || canManage) ? (
              <div className="mt-5 border-t border-line pt-4">
                <h4 className="flex flex-wrap items-center gap-x-2 text-[13.5px]">
                  <HandHeart className="size-4 text-ink-muted" /> Volunteers needed
                  {places.length ? (
                    <span className="font-normal text-ink-muted">
                      {placeTotals(places).filled} of {pluralize(placeTotals(places).needed, "place")} filled
                    </span>
                  ) : null}
                </h4>
                {places.length ? (
                  <PlacesList places={places} className="mt-1" />
                ) : (
                  <p className="mt-1 text-[13px] text-ink-secondary">
                    Say which jobs need people, and volunteers can pick one.{" "}
                    <Link href={`${base}/events/${event.id}?edit=1#roles-needed`} className="font-semibold text-primary-text underline-offset-4 hover:underline touch:inline-flex touch:min-h-10 touch:items-center">
                      Add jobs
                    </Link>
                  </p>
                )}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Organizing committee"
            description={committee.length ? pluralize(committee.length, "seat") : "Chair, Vice Chair and the seats that run the event."}
            actions={
              canManage ? (
                <AppointDialog
                  mode="event"
                  branchId={branch.id}
                  eventId={event.id}
                  people={options.people}
                  defaultPosition={chairSeat ? "Vice Chair" : "Chair"}
                  chair={chairSeat ? { id: chairSeat.user.id, name: fullName(chairSeat.user) } : undefined}
                  trigger={{ variant: "secondary", size: "sm", label: <><UserPlus /> Appoint</> }}
                />
              ) : null
            }
          />
          <CardContent className="space-y-1 pt-0">
            {committee.length ? (
              committee.map((s) => (
                <div key={s.assignmentId} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-hover">
                  <Avatar user={s.user} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/u/${s.user.handle ?? s.user.id}`} className="flex min-h-7 w-fit max-w-full items-center text-sm font-semibold hover:text-primary-text touch:min-h-10">
                      <span className="truncate">{fullName(s.user)}</span>
                    </Link>
                    <div className="truncate text-xs text-ink-muted">{s.user.headline ?? (s.user.handle ? `@${s.user.handle}` : "")}</div>
                  </div>
                  <Badge color={s.positionTitle === "Chair" ? "orange" : s.positionTitle === "Vice Chair" ? "peach" : "zinc"} size="xs">
                    {s.positionTitle ?? "Committee"}
                  </Badge>
                  {canManage ? <RemoveRoleButton assignmentId={s.assignmentId} label="Remove from committee" confirm={`Remove ${fullName(s.user)} as ${s.positionTitle ?? "committee member"}?`} /> : null}
                </div>
              ))
            ) : (
              <p className="px-2 py-4 text-sm text-ink-secondary">No committee yet.{canManage ? " Appoint a Chair to start." : ""}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6">
        <Section
          title="Teams"
          description={canManage ? "Publicity, finance, logistics, program. Add a team when that work needs its own people, then put volunteers on it." : "Who looks after which part of the event."}
          actions={
            canManage ? (
              <TeamDialog
                branchId={branch.id}
                branchSlug={branch.slug}
                eventId={event.id}
                chapters={[]}
                people={options.people}
                trigger={{ size: "sm", variant: "secondary", label: <><Plus /> New team</> }}
              />
            ) : null
          }
        >
          {teams.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {teams.map(({ team, members }) => {
                const leads = members.filter((m) => m.role === "lead");
                const rest = members.filter((m) => m.role !== "lead");
                return (
                  <Link key={team.id} href={`${base}/teams/${team.id}`} className="card-hover flex flex-col card bg-surface p-4">
                    <div className="flex items-start gap-3">
                      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", chipClass(team.color as ChipColor))}>
                        <UsersRound className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-[17px] leading-snug">{team.name}</h3>
                        <div className="mt-0.5 truncate text-xs text-ink-muted">
                          {leads.length ? `Led by ${leads.map((l) => l.user.firstName).join(" & ")}` : "No lead yet"}
                          {rest.length ? ` · ${pluralize(rest.length, "member")}` : ""}
                        </div>
                      </div>
                    </div>
                    {team.description ? <p className="mt-3 line-clamp-2 text-sm text-ink-secondary">{team.description}</p> : null}
                    <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                      {members.length ? <AvatarStack users={members.map((m) => m.user)} /> : <span className="text-xs text-ink-muted">Nobody yet</span>}
                      <span className="text-xs font-medium text-ink-muted">{pluralize(members.length, "person", "people")}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <Card>
              <CardContent className="flex items-center gap-3 py-5 text-sm text-ink-secondary">
                <Users className="size-4 shrink-0 text-ink-muted" />
                {canManage ? "No teams yet. Small events run fine on the committee alone; add teams when there is real work to split." : "No teams yet."}
              </CardContent>
            </Card>
          )}
        </Section>
      </div>

      <div className="mt-6 space-y-4">
        <VolunteersCard eventId={event.id} rows={seatRows} canManage={canManage} canInvite={canManage && event.status !== "cancelled" && event.status !== "proposed"} people={invitable} places={places} over={done} />
        <WaitingCard waiting={waiting} people={ctx.isAdmin ? everyone : null} />
        {runsIt && done ? <FeedbackCard participants={[...participants.values()]} rows={feedbackRows.map((r) => ({ ...r, feedback: { ...r.feedback, ...(maySeeRating(r.user.id, r.feedback.verifiedById) ? {} : { performanceRating: null, leadershipPoll: null }) } }))} viewerId={user.id} /> : null}
      </div>

      <div className="mt-6">
        <Section
          title="Tasks"
          description="Everything the committee and its teams need to do for this event."
          actions={
            canAddTasks ? (
              <TaskDialog
                branchId={branch.id}
                options={options}
                defaults={{ eventId: event.id, teamId: null }}
                trigger={{ size: "sm", label: <><Plus /> Add task</> }}
              />
            ) : null
          }
        >
          <Board rows={boardRows} branchId={branch.id} options={options} canCreate={canAddTasks} defaults={{ eventId: event.id, teamId: null }} />
        </Section>
      </div>

      {done && event.reportSubmittedAt ? (
        <Card className="mt-6">
          <CardHeader
            title="Event report"
            icon={<ClipboardCheck />}
            description={`Filed ${formatDateTime(event.reportSubmittedAt)}`}
            actions={canManage ? <ReportEventDialog event={event} /> : null}
          />
          <CardContent className="pt-0 text-sm">
            <dl className="grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-ink-muted">IEEE members who came</dt>
                <dd className="font-semibold">{event.attendeeCount ?? "Not given"}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Guests</dt>
                <dd className="font-semibold">{event.guestCount ?? "Not given"}</dd>
              </div>
              {showMoney ? (
                <div>
                  <dt className="text-xs text-ink-muted">Actual spend</dt>
                  <dd className="font-semibold">{money(event.budgetActual)}</dd>
                </div>
              ) : null}
              {event.reportNotes ? <p className="whitespace-pre-line break-words sm:col-span-3">{event.reportNotes}</p> : null}
            </dl>
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}

function Detail({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-bg text-primary-text [&_svg]:size-3.5">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs text-ink-muted">{label}</dt>
        <dd className="text-[13px] font-semibold">{children}</dd>
      </div>
    </div>
  );
}
