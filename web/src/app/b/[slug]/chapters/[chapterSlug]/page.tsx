/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Clock, FileCheck2, IdCard, UserPlus, UsersRound } from "lucide-react";
import { updateChapter } from "@/actions/chapters";
import { chapterNumbers } from "@/data/chapter-overview";
import { getChapter } from "@/data/chapters";
import { branchPeopleOptions } from "@/data/people";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { StaysOpen } from "@/components/ui/as-opened";
import { Avatar } from "@/components/ui/avatar";
import { Badge, chipClass } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { ApproveEventButton } from "@/components/features/approve-event-button";
import { QuickEventDialog } from "@/components/features/quick-event-dialog";
import { ReportEventDialog } from "@/components/features/report-event-dialog";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { PageHeader, StatCard } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { AppointDialog } from "@/components/features/appoint-dialog";
import { RemoveRoleButton } from "@/components/features/role-buttons";
import { TeamDialog } from "@/components/features/team-dialogs";
import { getBranchContext } from "@/lib/branch-context";
import { chapterValues } from "@/lib/form-values";
import { chapterLogo } from "@/lib/chapter-logos";
import { DONE_EVENT_STATUSES, EVENT_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_TYPE_LABELS, type ChipColor } from "@/lib/constants";
import { noDate } from "@/lib/event-places";
import { canManageChapter } from "@/lib/permissions";
import { cn, formatDate, fullName } from "@/lib/utils";
import { currentYear } from "@/lib/year";

/** Rows shown before the rest folds away. */
const FIRST = 8;

export default async function ChapterPage({ params }: PageProps<"/b/[slug]/chapters/[chapterSlug]">) {
  const { slug, chapterSlug } = await params;
  const ctx = await getBranchContext(slug);
  const { branch, base, user } = ctx;
  const year = currentYear(branch.yearStartMonth);
  const data = await getChapter(branch.id, chapterSlug, year);
  if (!data) notFound();
  const { chapter, catalog, officers, teams, events } = data;
  const canManage = canManageChapter(user, branch.id, chapter.id);
  const [people, numbers] = await Promise.all([
    canManage ? branchPeopleOptions(branch.id) : [],
    chapterNumbers(branch.id, [{ id: chapter.id, society: catalog.name }], year),
  ]);
  const n = numbers.get(chapter.id)!;
  const toGo = n.finished - n.onVtools;
  // Not worth folding away one or two.
  const first = events.length > FIRST + 2 ? FIRST : events.length;
  const row = (e: (typeof events)[number]) => <EventRow key={e.id} event={e} href={`${base}/events/${e.id}`} canManage={canManage} />;
  const logo = chapterLogo(catalog.code);

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`${base}/chapters`} className="inline-flex min-h-7 items-center hover:underline touch:min-h-10">
            Chapters
          </Link>
        }
        title={
          logo ? (
            <>
              <span className="inline-flex rounded-[var(--radius-control)] bg-plate px-3.5 py-2.5 align-top">
                <img src={logo.full.src} width={logo.full.width} height={logo.full.height} alt="" aria-hidden className="h-auto max-h-14 w-auto max-w-full object-contain sm:max-w-[340px]" />
              </span>
              <span className="sr-only">{catalog.name}</span>
            </>
          ) : (
            catalog.name
          )
        }
        description={chapter.description ?? undefined}
        actions={
          canManage ? (
            <AppointDialog
              mode="chapter"
              branchId={branch.id}
              chapterId={chapter.id}
              people={people}
              trigger={{ variant: "gradient", label: <><UserPlus /> Appoint to ExCom</> }}
            />
          ) : null
        }
      />

      <div className={cn("mb-4 grid grid-cols-2 gap-3", n.members === null ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
        {n.members === null ? null : <StatCard label="IEEE members" value={n.members} hint="On the branch roster" icon={<IdCard />} className="px-4 sm:px-5" />}
        <StatCard label="Events" value={n.events} hint={`In ${year.label}`} icon={<CalendarDays />} className="px-4 sm:px-5" />
        <StatCard label="Volunteer hours" value={n.hours} hint={`Verified in ${year.label}`} icon={<Clock />} className="px-4 sm:px-5" />
        <StatCard
          label="On vTools"
          value={n.finished ? `${n.onVtools} of ${n.finished}` : 0}
          hint={n.finished ? (toGo ? `${toGo} finished, still to report` : "Every finished event is reported") : "No finished events yet"}
          icon={<FileCheck2 />}
          tone={toGo ? "warning" : "default"}
          className="px-4 sm:px-5"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="self-start lg:col-span-2">
          <CardHeader
            title="Events"
            actions={
              <>
                <ButtonLink href={`${base}/events?chapter=${chapter.id}`} variant="ghost" size="sm">
                  See all
                </ButtonLink>
                {ctx.canCreateEvent ? <QuickEventDialog branchId={branch.id} branchSlug={branch.slug} chapterId={chapter.id} appearance="chapter" label="New" /> : null}
              </>
            }
          />
          <CardContent className="space-y-2 pt-0">
            {events.length ? events.slice(0, first).map(row) : <p className="text-sm text-ink-secondary">No events in {year.label} yet.</p>}
            {events.length > first ? (
              <details className="group space-y-2">
                <summary className="flex min-h-10 cursor-pointer select-none items-center px-3 text-[13px] font-semibold text-primary-text">
                  <span className="group-open:hidden">Show {events.length - first} more</span>
                  <span className="hidden group-open:inline">Show fewer</span>
                </summary>
                {events.slice(first).map(row)}
              </details>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Chapter ExCom"
              actions={
                <ButtonLink href={`${base}/members?chapter=${chapter.slug}`} variant="ghost" size="sm">
                  See its people
                </ButtonLink>
              }
            />
            <CardContent className="space-y-1 pt-0">
              {officers.length ? (
                officers.map(({ role, user: u }) => (
                  <div key={role.id} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-hover">
                    <Avatar user={u} size="md" />
                    <Link href={`/u/${u.handle ?? u.id}`} className="min-w-0 flex-1 py-1 hover:text-primary-text">
                      <span className="block truncate text-sm font-semibold" title={fullName(u)}>
                        {fullName(u)}
                      </span>
                      <span className="block truncate text-xs text-ink-muted">{role.positionTitle ?? "ExCom"}</span>
                    </Link>
                    {canManage ? <RemoveRoleButton assignmentId={role.id} label={`Remove ${fullName(u)} from ExCom`} confirm={`Remove ${fullName(u)} as ${role.positionTitle ?? "ExCom member"}?`} /> : null}
                  </div>
                ))
              ) : (
                <p className="text-sm text-ink-secondary">No ExCom seats yet.{canManage ? " Appoint the Chair first." : ""}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title="Teams"
              actions={
                canManage ? (
                  <TeamDialog
                    branchId={branch.id}
                    branchSlug={branch.slug}
                    chapters={[]}
                    people={people}
                    lockedChapterId={chapter.id}
                    trigger={{ variant: "secondary", size: "sm", label: <><UsersRound /> New</> }}
                  />
                ) : null
              }
            />
            <CardContent className="space-y-2 pt-0">
              {teams.length ? (
                teams.map((t) => (
                  <Link key={t.id} href={`${base}/teams/${t.id}`} className="flex min-h-10 items-center gap-2.5 rounded-2xl bg-raised/60 px-3 py-2 text-sm transition-colors hover:bg-raised">
                    <span className={cn("size-2 shrink-0", chipClass(t.color as ChipColor), "bg-current")} />
                    <span className="truncate font-semibold">{t.name}</span>
                    {t.kind === "event" ? (
                      <Badge size="xs" className="ml-auto shrink-0">
                        OC
                      </Badge>
                    ) : null}
                  </Link>
                ))
              ) : (
                <p className="text-sm text-ink-secondary">No teams under this chapter.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {canManage ? (
        <Card className="mt-4">
          <details className="group">
          <summary className="flex cursor-pointer select-none items-center justify-between px-4 py-3 text-[14px] font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
            Edit chapter
            <span className="text-[12px] font-medium text-ink-muted group-open:hidden">Show</span>
          </summary>
          <ActionForm action={updateChapter}>
            <input type="hidden" name="chapterId" value={chapter.id} />
            <CardContent className="pt-0">
              <FormError className="mb-4" />
              <StaysOpen values={chapterValues(chapter)} className="space-y-4">
                <Field name="name" label="Display name">
                  <Input defaultValue={chapter.name} required />
                </Field>
                <Field name="description" label="Description" optional>
                  <Textarea defaultValue={chapter.description ?? ""} rows={3} />
                </Field>
              </StaysOpen>
            </CardContent>
            <CardFooter>
              <SubmitButton pendingText="Saving…">Save</SubmitButton>
            </CardFooter>
          </ActionForm>
          </details>
        </Card>
      ) : null}
    </>
  );
}

type ChapterEvent = NonNullable<Awaited<ReturnType<typeof getChapter>>>["events"][number];

function EventRow({ event: e, href, canManage }: { event: ChapterEvent; href: string; canManage: boolean }) {
  const onVtools = e.closeout.includes("vtools");
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl bg-raised/60 px-3 py-2 text-sm">
      <Link href={href} className="min-w-0 flex-1 basis-40 py-1 hover:text-primary-text">
        <span className="block truncate font-semibold" title={e.title}>
          {e.title}
        </span>
        <span className="block text-xs text-ink-muted">
          {EVENT_TYPE_LABELS[e.type]} · {e.startsAt ? formatDate(e.startsAt) : noDate(e.status)}
          {DONE_EVENT_STATUSES.includes(e.status) ? (
            <>
              {" · "}
              <span className={onVtools ? undefined : "text-warning-dark"}>{onVtools ? "on vTools" : "not on vTools yet"}</span>
            </>
          ) : null}
        </span>
      </Link>
      {canManage && e.status === "proposed" ? <ApproveEventButton eventId={e.id} /> : null}
      {canManage && e.status === "completed" ? (
        // Only these fields: the budget is for the people who run the event.
        <ReportEventDialog
          event={{ id: e.id, title: e.title, attendeeCount: e.attendeeCount, guestCount: e.guestCount, budgetActual: e.budgetActual, reportNotes: e.reportNotes, reportSubmittedAt: e.reportSubmittedAt }}
        />
      ) : (
        <Badge color={EVENT_STATUS_COLORS[e.status]} size="xs" className="shrink-0">
          {EVENT_STATUS_LABELS[e.status]}
        </Badge>
      )}
    </div>
  );
}
