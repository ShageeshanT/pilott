/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { UserPlus, UsersRound } from "lucide-react";
import { updateChapter } from "@/actions/chapters";
import { getChapter } from "@/data/chapters";
import { branchPeopleOptions } from "@/data/people";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge, chipClass } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApproveEventButton } from "@/components/features/approve-event-button";
import { QuickEventDialog } from "@/components/features/quick-event-dialog";
import { ReportEventDialog } from "@/components/features/report-event-dialog";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { AppointDialog } from "@/components/features/appoint-dialog";
import { RemoveRoleButton } from "@/components/features/role-buttons";
import { TeamDialog } from "@/components/features/team-dialogs";
import { getBranchContext } from "@/lib/branch-context";
import { chapterLogo } from "@/lib/chapter-logos";
import { EVENT_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_TYPE_LABELS, type ChipColor } from "@/lib/constants";
import { canApproveEvent, canManageChapter } from "@/lib/permissions";
import { cn, formatDate, fullName } from "@/lib/utils";

export default async function ChapterPage({ params }: PageProps<"/b/[slug]/chapters/[chapterSlug]">) {
  const { slug, chapterSlug } = await params;
  const ctx = await getBranchContext(slug);
  const { branch, base, user } = ctx;
  const data = await getChapter(branch.id, chapterSlug);
  if (!data) notFound();
  const { chapter, catalog, officers, teams, events } = data;
  const canManage = canManageChapter(user, branch.id, chapter.id);
  const people = canManage ? await branchPeopleOptions(branch.id) : [];
  const logo = chapterLogo(catalog.code);

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`${base}/chapters`} className="hover:underline">
            Chapters
          </Link>
        }
        title={
          logo ? (
            <>
              <span className="inline-flex rounded-[var(--radius-control)] bg-plate px-3.5 py-2.5 align-top">
                <img src={logo.src} alt="" aria-hidden className="h-12 w-auto max-w-[300px] object-contain" />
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
              trigger={
                <Button variant="gradient">
                  <UserPlus /> Appoint to ExCom
                </Button>
              }
            />
          ) : null
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Chapter ExCom" description="The committee that runs this chapter." />
          <CardContent className="space-y-1 pt-0">
            {officers.length ? (
              officers.map(({ role, user: u }) => (
                <div key={role.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-hover">
                  <Avatar user={u} size="md" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/u/${u.handle ?? u.id}`} className="block truncate text-sm font-semibold hover:text-primary-text">
                      {fullName(u)}
                    </Link>
                    <div className="truncate text-xs text-ink-muted">{u.headline ?? u.email}</div>
                  </div>
                  <Badge color="purple">{role.positionTitle ?? "ExCom"}</Badge>
                  {canManage ? <RemoveRoleButton assignmentId={role.id} label="Remove from ExCom" confirm={`Remove ${fullName(u)} as ${role.positionTitle ?? "ExCom member"}?`} /> : null}
                </div>
              ))
            ) : (
              <p className="px-2 py-4 text-sm text-ink-secondary">No ExCom seats yet.{canManage ? "Appoint the Chair first." : ""}</p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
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
                    trigger={
                      <Button variant="secondary" size="sm">
                        <UsersRound /> New
                      </Button>
                    }
                  />
                ) : null
              }
            />
            <CardContent className="space-y-2 pt-0">
              {teams.length ? (
                teams.map((t) => (
                  <Link key={t.id} href={`${base}/teams/${t.id}`} className="flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm transition-colors hover:bg-raised bg-raised/60">
                    <span className={cn("size-2 shrink-0", chipClass(t.color as ChipColor), "bg-current")} />
                    <span className="truncate font-semibold">{t.name}</span>
                    {t.kind === "event" ? (
                      <Badge size="xs" className="ml-auto">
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

          <Card>
            <CardHeader
              title="Events"
              actions={
                ctx.canCreateEvent ? (
                  <QuickEventDialog
                    branchId={branch.id}
                    branchSlug={branch.slug}
                    chapterId={chapter.id}
                    canApproveNow={user.isOwner}
                    appearance="chapter"
                    label="New"
                  />
                ) : null
              }
            />
            <CardContent className="space-y-2 pt-0">
              {events.length ? (
                events.map((e) => (
                  <div key={e.id} className="flex items-center gap-2 rounded-2xl px-3 py-2.5 text-sm bg-raised/60">
                    <Link href={`${base}/events/${e.id}`} className="min-w-0 flex-1 hover:text-primary-text">
                      <span className="block truncate font-semibold">{e.title}</span>
                      <span className="block text-xs text-ink-muted">
                        {EVENT_TYPE_LABELS[e.type]} · {formatDate(e.startsAt)}
                      </span>
                    </Link>
                    {e.status === "proposed" && canApproveEvent(user, { branchId: branch.id, chapterId: chapter.id }) ? (
                      <ApproveEventButton eventId={e.id} />
                    ) : null}
                    {canManage && e.status === "completed" ? (
                      <ReportEventDialog event={{ id: e.id, title: e.title, attendeeCount: null, guestCount: null, budgetActual: null, reportNotes: null, reportSubmittedAt: null }} />
                    ) : (
                      <Badge color={EVENT_STATUS_COLORS[e.status]} size="xs">
                        {EVENT_STATUS_LABELS[e.status]}
                      </Badge>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-sm text-ink-secondary">No events yet.</p>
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
            <CardContent className="space-y-4 pt-0">
              <FormError />
              <Field name="name" label="Display name">
                <Input defaultValue={chapter.name} required />
              </Field>
              <Field name="description" label="Description" optional>
                <Textarea defaultValue={chapter.description ?? ""} rows={3} />
              </Field>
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
