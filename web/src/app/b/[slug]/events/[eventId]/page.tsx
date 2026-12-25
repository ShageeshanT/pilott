import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, Banknote, CalendarDays, ClipboardCheck, MapPin, Pencil, Plus, Trash2, UserPlus, Users, UsersRound, Video } from "lucide-react";
import { deleteEvent } from "@/actions/events";
import { listBranchChapters } from "@/data/chapters";
import { getEvent } from "@/data/events";
import { branchOptions } from "@/data/options";
import { listTasks } from "@/data/tasks";
import { getEventFeedback, getEventVolunteers, getMyFeedback, getVolunteerRecord } from "@/data/volunteering";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Badge, chipClass } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { PageHeader, Section } from "@/components/ui/page-header";
import { AppointDialog } from "@/components/features/appoint-dialog";
import { Board } from "@/components/features/board";
import { EventForm } from "@/components/features/event-form";
import { EventStatusBar } from "@/components/features/event-status-bar";
import { ReportEventDialog } from "@/components/features/report-event-dialog";
import { RemoveRoleButton } from "@/components/features/role-buttons";
import { TaskDialog } from "@/components/features/task-dialog";
import { TeamDialog } from "@/components/features/team-dialogs";
import type { InvitePerson } from "@/components/features/volunteer/event-dialogs";
import { FeedbackCard, SeatNotice, VolunteersCard, type Participant } from "@/components/features/volunteer/event-volunteers";
import { getBranchContext } from "@/lib/branch-context";
import { DONE_EVENT_STATUSES, EVENT_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_TYPE_COLORS, EVENT_TYPE_LABELS, OPEN_EVENT_STATUSES, type ChipColor } from "@/lib/constants";
import { canAppointEventChair, canApproveEvent, canEditTask, canManageEvent, canSeeEventPeople, isEventExcom, isTeamMember } from "@/lib/permissions";
import { chapterShort, cn, formatDateTime, fullName, pluralize } from "@/lib/utils";

function money(v: string | null) {
  if (!v) return "—";
  return `LKR ${Number(v).toLocaleString("en-LK", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export default async function EventPage({ params, searchParams }: PageProps<"/b/[slug]/events/[eventId]">) {
  const { slug, eventId } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const { branch, base, user } = ctx;
  const data = await getEvent(branch.id, eventId);
  if (!data) notFound();
  const { event, lead, chapters: organisers, committee, teams } = data;
  const scope = { ...event, chapterIds: organisers.map((c) => c.id) };
  const canManage = canManageEvent(user, scope);
  const canAppointChair = canAppointEventChair(user, scope);
  const canApprove = canApproveEvent(user, scope);
  const editing = sp.edit === "1" && canManage;

  if (editing) {
    const [chapters, options] = await Promise.all([listBranchChapters(branch.id), branchOptions(branch.id)]);
    return (
      <>
        <PageHeader
          eyebrow={
            <Link href={`${base}/events/${event.id}`} className="hover:underline">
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
          pickChair={canAppointChair}
          canApproveBranchWide={false}
          approvableChapterIds={[]}
          cancelHref={`${base}/events/${event.id}`}
        />
      </>
    );
  }

  const open = OPEN_EVENT_STATUSES.includes(event.status);
  const done = DONE_EVENT_STATUSES.includes(event.status);
  const [tasks, options, seatRows, record, myFeedback, feedbackRows] = await Promise.all([
    ctx.volunteerOnly ? Promise.resolve([]) : listTasks(branch.id, { eventId: event.id, status: "all" }),
    ctx.volunteerOnly ? Promise.resolve({ people: [], events: [], teams: [], teamsFull: [] }) : branchOptions(branch.id),
    getEventVolunteers(event.id),
    getVolunteerRecord(user.id, branch.id),
    getMyFeedback(event.id, user.id),
    canManage && done ? getEventFeedback(event.id) : Promise.resolve([]),
  ]);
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
  const onCommittee = isEventExcom(user, event.id);
  const onATeam = teams.some((t) => isTeamMember(user, t.team.id));
  const onThisOc = onCommittee || onATeam || mySeat?.status === "registered";
  const seePeople = canSeeEventPeople(user, scope, onThisOc);
  const canAddTasks = canManage || onCommittee || onATeam;
  const showReport = event.status === "completed" || event.status === "reported";
  const boardRows = tasks.map((r) => ({ ...r, editable: canEditTask(user, r.task, event.leadUserId) }));
  const hasChair = committee.some((s) => s.positionTitle === "Chair");

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`${base}/events`} className="hover:underline">
            Events
          </Link>
        }
        title={event.title}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge color={EVENT_STATUS_COLORS[event.status]} dot>
              {EVENT_STATUS_LABELS[event.status]}
            </Badge>
            <Badge color={EVENT_TYPE_COLORS[event.type]}>{EVENT_TYPE_LABELS[event.type]}</Badge>
            {organisers.length ? (
              <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                {organisers.map((c, i) => (
                  <Fragment key={c.id}>
                    {i > 0 ? <span className="text-ink-muted">×</span> : null}
                    <Link href={`${base}/chapters/${c.slug}`} title={c.name} className="underline-offset-4 hover:underline">
                      {organisers.length > 1 ? chapterShort(c.name) : c.name}
                    </Link>
                  </Fragment>
                ))}
              </span>
            ) : (
              <span className="text-sm text-ink-muted">Student Branch event</span>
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
            {canApprove ? (
              <ConfirmButton action={deleteEvent} payload={{ eventId: event.id, branchSlug: branch.slug }} confirm={`Delete "${event.title}" with its committee, teams and tasks?`} variant="ghost" size="icon" aria-label="Delete event" className="text-danger-dark hover:bg-danger-soft">
                <Trash2 />
              </ConfirmButton>
            ) : null}
          </>
        }
      />

      <EventStatusBar event={event} canApprove={canApprove} canManage={canManage} />

      {user.isOwner ? null : (
        <SeatNotice event={event} base={base} open={open} done={done} mySeat={mySeat} onEvent={participants.has(user.id)} myFeedback={myFeedback} slots={record.slots} />
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Details" />
          <CardContent className="pt-0">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail icon={<CalendarDays />} label="When">
                {event.startsAt ? formatDateTime(event.startsAt) : "To be decided"}
                {event.endsAt ? <span className="block text-xs font-normal text-ink-muted">until {formatDateTime(event.endsAt)}</span> : null}
              </Detail>
              <Detail icon={event.isOnline ? <Video /> : <MapPin />} label="Where">
                {event.isOnline ? "Online" : (event.venue ?? "To be decided")}
                {event.isOnline && event.venue ? <span className="block text-xs font-normal text-ink-muted">{event.venue}</span> : null}
              </Detail>
              <Detail icon={<Banknote />} label="Budget">
                {money(event.budgetEstimate)} <span className="text-xs font-normal text-ink-muted">estimated</span>
                {event.budgetActual ? <span className="block text-xs font-normal text-ink-muted">{money(event.budgetActual)} actual</span> : null}
              </Detail>
              <Detail icon={<Award />} label="Chair">
                {lead ? (
                  <Link href={`/u/${lead.handle ?? lead.id}`} className="inline-flex items-center gap-2 hover:text-primary-text">
                    <Avatar user={lead} size="xs" /> {fullName(lead)}
                  </Link>
                ) : (
                  "Not appointed yet"
                )}
              </Detail>
            </dl>
            {event.description ? <p className="mt-4 whitespace-pre-line text-[13.5px] leading-relaxed text-ink">{event.description}</p> : null}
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
                  canAppointChair={canAppointChair}
                  defaultPosition={hasChair || !canAppointChair ? "Vice Chair" : "Chair"}
                  trigger={
                    <Button variant="secondary" size="sm">
                      <UserPlus /> Appoint
                    </Button>
                  }
                />
              ) : null
            }
          />
          <CardContent className="space-y-1 pt-0">
            {committee.length ? (
              seePeople ? (
              committee.map((s) => (
                <div key={s.assignmentId} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-hover">
                  <Avatar user={s.user} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/u/${s.user.handle ?? s.user.id}`} className="block truncate text-sm font-semibold hover:text-primary-text">
                      {fullName(s.user)}
                    </Link>
                    <div className="truncate text-xs text-ink-muted">{s.user.headline ?? s.user.email}</div>
                  </div>
                  <Badge color={s.positionTitle === "Chair" ? "orange" : s.positionTitle === "Vice Chair" ? "peach" : "zinc"} size="xs">
                    {s.positionTitle ?? "Committee"}
                  </Badge>
                  {canManage ? <RemoveRoleButton assignmentId={s.assignmentId} label="Remove from committee" confirm={`Remove ${fullName(s.user)} as ${s.positionTitle ?? "committee member"}?`} /> : null}
                </div>
              ))
              ) : (
                <p className="px-2 py-4 text-sm text-ink-secondary">{pluralize(committee.length, "committee seat")} filled. Names are visible to the OC.</p>
              )
            ) : (
              <p className="px-2 py-4 text-sm text-ink-secondary">No committee yet.{canManage ? " Appoint a Chair to start." : ""}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6">
        <Section
          title="Teams"
          description="Each team has a lead and members. Publicity, logistics, program: whatever this event needs."
          actions={
            canManage ? (
              <TeamDialog
                branchId={branch.id}
                branchSlug={branch.slug}
                eventId={event.id}
                chapters={[]}
                people={options.people}
                trigger={
                  <Button size="sm" variant="secondary">
                    <Plus /> New team
                  </Button>
                }
              />
            ) : null
          }
        >
          {teams.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {teams.map(({ team, members }) => {
                const leads = members.filter((m) => m.role === "lead");
                const rest = members.filter((m) => m.role !== "lead");
                const cardClass = "card-hover flex flex-col card bg-surface p-4";
                const inner = (
                  <>
                    <div className="flex items-start gap-3">
                      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", chipClass(team.color as ChipColor))}>
                        <UsersRound className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-[17px] leading-snug">{team.name}</h3>
                        <div className="mt-0.5 truncate text-xs text-ink-muted">
                          {seePeople ? (leads.length ? `Led by ${leads.map((l) => l.user.firstName).join("&")}` : "No lead yet") : "Event team"}
                          {rest.length ? ` · ${pluralize(rest.length, "member")}` : ""}
                        </div>
                      </div>
                    </div>
                    {team.description ? <p className="mt-3 line-clamp-2 text-sm text-ink-secondary">{team.description}</p> : null}
                    <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                      {seePeople && members.length ? <AvatarStack users={members.map((m) => m.user)} /> : <span className="text-xs text-ink-muted">{members.length ? pluralize(members.length, "person", "people") : "Nobody yet"}</span>}
                      {seePeople ? <span className="text-xs font-medium text-ink-muted">{pluralize(members.length, "person", "people")}</span> : null}
                    </div>
                  </>
                );
                return ctx.volunteerOnly ? (
                  <div key={team.id} className={cardClass}>
                    {inner}
                  </div>
                ) : (
                  <Link key={team.id} href={`${base}/teams/${team.id}`} className={cardClass}>
                    {inner}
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
        <VolunteersCard eventId={event.id} rows={seePeople ? seatRows : []} canManage={canManage} canInvite={canManage && event.status !== "cancelled" && event.status !== "proposed"} people={invitable} />
        {canManage && done ? <FeedbackCard participants={[...participants.values()]} rows={feedbackRows} viewerId={user.id} /> : null}
      </div>

      {canAddTasks || onATeam || onCommittee ? (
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
                trigger={
                  <Button size="sm">
                    <Plus /> Add task
                  </Button>
                }
              />
            ) : null
          }
        >
          <Board rows={boardRows} branchId={branch.id} options={options} canCreate={canAddTasks} defaults={{ eventId: event.id, teamId: null }} />
        </Section>
      </div>
      ) : null}

      {showReport ? (
        <Card className="mt-6">
          <CardHeader
            title="Post-event report"
            icon={<ClipboardCheck />}
            description={event.reportSubmittedAt ? `Submitted ${formatDateTime(event.reportSubmittedAt)}` : "Not filed yet."}
            actions={canManage ? <ReportEventDialog event={event} /> : null}
          />
          <CardContent className="pt-0 text-sm">
            {event.reportSubmittedAt ? (
              <dl className="grid gap-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-ink-muted">Attendees</dt>
                  <dd className="font-semibold">{event.attendeeCount ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Guests</dt>
                  <dd className="font-semibold">{event.guestCount ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Actual spend</dt>
                  <dd className="font-semibold">{money(event.budgetActual)}</dd>
                </div>
                {event.reportNotes ? <p className="whitespace-pre-line sm:col-span-3">{event.reportNotes}</p> : null}
              </dl>
            ) : (
              <p className="text-ink-secondary">File it from the button above. Attendees are the only required field.</p>
            )}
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
