import Link from "next/link";
import { notFound } from "next/navigation";
import { Banknote, CalendarDays, ClipboardCheck, MapPin, Pencil, Plus, Trash2, Users, Video } from "lucide-react";
import { deleteEvent, submitReport } from "@/actions/events";
import { listBranchChapters } from "@/data/chapters";
import { getEvent } from "@/data/events";
import { branchOptions } from "@/data/options";
import { listTasks } from "@/data/tasks";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { PageHeader, Section } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { Board } from "@/components/features/board";
import { EventForm } from "@/components/features/event-form";
import { EventStatusBar } from "@/components/features/event-status-bar";
import { RemoveRoleButton, ToggleLeadButton } from "@/components/features/role-buttons";
import { TaskDialog } from "@/components/features/task-dialog";
import { AddMembersDialog } from "@/components/features/team-dialogs";
import { getBranchContext } from "@/lib/branch-context";
import { EVENT_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_TYPE_COLORS, EVENT_TYPE_LABELS } from "@/lib/constants";
import { canApproveEvent, canEditTask, canManageEvent, isTeamMember } from "@/lib/permissions";
import { formatDateTime, fullName } from "@/lib/utils";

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
  const { event, lead, chapterName, chapterSlug, oc, ocMembers } = data;
  const canManage = canManageEvent(user, event);
  const canApprove = canApproveEvent(user, event);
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
          canApprove={canApprove}
          cancelHref={`${base}/events/${event.id}`}
        />
      </>
    );
  }

  const [tasks, options] = await Promise.all([listTasks(branch.id, { eventId: event.id, status: "all" }), branchOptions(branch.id)]);
  const inOc = oc ? isTeamMember(user, oc.id) : false;
  const canAddTasks = canManage || inOc || ctx.canContribute;
  const showReport = event.status === "completed" || event.status === "reported";
  const boardRows = tasks.map((r) => ({ ...r, editable: canEditTask(user, r.task, event.leadUserId) }));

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
            {chapterName && chapterSlug ? (
              <Link href={`${base}/chapters/${chapterSlug}`} className="text-sm hover:underline">
                {chapterName}
              </Link>
            ) : null}
          </span>
        }
        actions={
          <>
            {canManage ? (
              <ButtonLink href={`${base}/events/${event.id}?edit=1`} variant="outline" pill>
                <Pencil /> Edit
              </ButtonLink>
            ) : null}
            {canApprove ? (
              <ConfirmButton action={deleteEvent} payload={{ eventId: event.id, branchSlug: branch.slug }} confirm={`Delete "${event.title}" with its OC and tasks?`} variant="ghost" size="icon" aria-label="Delete event" className="text-danger-dark hover:bg-danger-soft">
                <Trash2 />
              </ConfirmButton>
            ) : null}
          </>
        }
      />

      <EventStatusBar event={event} canApprove={canApprove} canManage={canManage} />

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 animate-fade-up stagger-1">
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
              <Detail icon={<Users />} label="Lead">
                {lead ? (
                  <Link href={`/u/${lead.handle ?? lead.id}`} className="inline-flex items-center gap-2 hover:text-primary-text">
                    <Avatar user={lead} size="xs" /> {fullName(lead)}
                  </Link>
                ) : (
                  "Unassigned"
                )}
              </Detail>
            </dl>
            {event.description ? <p className="mt-4 whitespace-pre-line text-[13.5px] leading-relaxed text-ink">{event.description}</p> : null}
          </CardContent>
        </Card>

        <Card className="animate-fade-up stagger-2">
          <CardHeader
            title="Organizing committee"
            description={oc ? <Link href={`${base}/teams/${oc.id}`} className="hover:underline">{oc.name}</Link> : undefined}
            actions={oc && canManage ? <AddMembersDialog teamId={oc.id} people={options.people} existingIds={ocMembers.map((m) => m.user.id)} /> : null}
          />
          <CardContent className="space-y-1 pt-0">
            {ocMembers.length ? (
              ocMembers.map((m) => (
                <div key={m.assignmentId} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-hover">
                  <Avatar user={m.user} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/u/${m.user.handle ?? m.user.id}`} className="block truncate text-sm font-semibold hover:text-primary-text">
                      {fullName(m.user)}
                    </Link>
                    <div className="truncate text-xs text-ink-muted">{m.role === "lead" ? "Lead" : "Member"}</div>
                  </div>
                  {canManage ? (
                    <div className="flex">
                      <ToggleLeadButton assignmentId={m.assignmentId} isLead={m.role === "lead"} />
                      <RemoveRoleButton assignmentId={m.assignmentId} label="Remove from OC" confirm={`Remove ${fullName(m.user)} from the OC?`} />
                    </div>
                  ) : null}
                </div>
              ))
            ) : (
              <p className="px-2 py-4 text-sm text-ink-secondary">No one on the OC yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6">
        <Section
          title="Tasks"
          description="Everything the OC needs to do for this event."
          actions={
            canAddTasks ? (
              <TaskDialog
                branchId={branch.id}
                options={options}
                defaults={{ eventId: event.id, teamId: oc?.id ?? null }}
                trigger={
                  <Button size="sm" pill>
                    <Plus /> Add task
                  </Button>
                }
              />
            ) : null
          }
        >
          <Board rows={boardRows} branchId={branch.id} options={options} canCreate={canAddTasks} defaults={{ eventId: event.id, teamId: oc?.id ?? null }} />
        </Section>
      </div>

      {showReport ? (
        <Card className="mt-6 animate-fade-up">
          <CardHeader
            title="Post-event report"
            icon={<ClipboardCheck />}
            description={event.reportSubmittedAt ? `Submitted ${formatDateTime(event.reportSubmittedAt)}` : "Fill this in once the event is over, then mark it reported."}
          />
          {canManage ? (
            <ActionForm action={submitReport}>
              <input type="hidden" name="eventId" value={event.id} />
              <CardContent className="grid gap-4 pt-0 sm:grid-cols-3">
                <FormError className="sm:col-span-3" />
                <Field name="attendeeCount" label="Attendees (IEEE members)">
                  <Input type="number" min={0} defaultValue={event.attendeeCount ?? ""} required />
                </Field>
                <Field name="guestCount" label="Guests (non-members)" optional>
                  <Input type="number" min={0} defaultValue={event.guestCount ?? ""} />
                </Field>
                <Field name="budgetActual" label="Actual spend (LKR)" optional>
                  <Input inputMode="decimal" defaultValue={event.budgetActual ?? ""} />
                </Field>
                <Field name="reportNotes" label="Summary" optional className="sm:col-span-3" hint="Outcomes, learnings, sponsors, anything the Section report needs.">
                  <Textarea rows={5} defaultValue={event.reportNotes ?? ""} />
                </Field>
              </CardContent>
              <CardFooter>
                <SubmitButton pendingText="Submitting…">
                  <ClipboardCheck /> {event.reportSubmittedAt ? "Update report" : "Submit report"}
                </SubmitButton>
              </CardFooter>
            </ActionForm>
          ) : (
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
                <p className="text-ink-secondary">Report not submitted yet.</p>
              )}
            </CardContent>
          )}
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
