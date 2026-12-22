import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Pencil, Plus, Trash2, UsersRound } from "lucide-react";
import { deleteTeam } from "@/actions/teams";
import { branchOptions } from "@/data/options";
import { listTasks } from "@/data/tasks";
import { getTeam } from "@/data/teams";
import { Avatar } from "@/components/ui/avatar";
import { Badge, chipClass } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ChapterMark } from "@/components/ui/chapter-logo";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { PageHeader, Section } from "@/components/ui/page-header";
import { Board } from "@/components/features/board";
import { RemoveRoleButton, ToggleLeadButton } from "@/components/features/role-buttons";
import { TaskDialog } from "@/components/features/task-dialog";
import { AddMembersDialog, TeamDialog } from "@/components/features/team-dialogs";
import { getBranchContext } from "@/lib/branch-context";
import type { ChipColor } from "@/lib/constants";
import { canEditTask, canManageBranch, canManageTeam, isChapterExcom, isEventExcom, isTeamMember } from "@/lib/permissions";
import { cn, fullName } from "@/lib/utils";

export default async function TeamPage({ params }: PageProps<"/b/[slug]/teams/[teamId]">) {
  const { slug, teamId } = await params;
  const ctx = await getBranchContext(slug);
  const { branch, base, user } = ctx;
  const data = await getTeam(branch.id, teamId);
  if (!data) notFound();
  const { team, members, eventTitle, eventId, chapterName, chapterSlug, chapterIds } = data;
  const canManage = canManageTeam(user, { ...team, chapterIds });
  // Leads run the team but do not dissolve it; that is for the ExCom above it (or the event committee for event teams).
  const canDelete = canManageBranch(user, branch.id) || chapterIds.some((id) => isChapterExcom(user, id)) || (team.eventId ? isEventExcom(user, team.eventId) : false);
  const [tasks, options] = await Promise.all([listTasks(branch.id, { teamId: team.id, status: "all" }), branchOptions(branch.id)]);
  const canAddTasks = canManage || isTeamMember(user, team.id) || ctx.canContribute;
  const boardRows = tasks.map((r) => ({ ...r, editable: canEditTask(user, r.task, r.eventLeadId) }));

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`${base}/teams`} className="inline-flex min-h-7 items-center hover:underline touch:min-h-10 touch:min-w-10">
            Teams
          </Link>
        }
        title={
          <span className="inline-flex items-center gap-3">
            <span className={cn("flex size-10 items-center justify-center rounded-xl", chipClass(team.color as ChipColor))}>
              {team.kind === "event" ? <CalendarDays className="size-5" /> : <UsersRound className="size-5" />}
            </span>
            {team.name}
          </span>
        }
        description={team.description ?? (eventTitle ? `Team for ${eventTitle}` : undefined)}
        actions={
          <>
            {eventId ? (
              <ButtonLink href={`${base}/events/${eventId}`} variant="outline">
                <CalendarDays /> Open event
              </ButtonLink>
            ) : null}
            {canManage ? (
              <TeamDialog
                branchId={branch.id}
                branchSlug={branch.slug}
                chapters={[]}
                people={options.people}
                team={team}
                trigger={{ variant: "outline", label: <><Pencil /> Edit</> }}
              />
            ) : null}
            {canDelete ? (
              <ConfirmButton action={deleteTeam} payload={{ teamId: team.id, branchSlug: branch.slug }} confirm={`Delete "${team.name}"? Tasks stay but lose their team.`} variant="ghost" size="icon" className="text-danger-dark hover:bg-danger-soft" aria-label="Delete team">
                <Trash2 />
              </ConfirmButton>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader
            title="Members"
            description={chapterName && chapterSlug ? <Link href={`${base}/chapters/${chapterSlug}`} className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 hover:underline"><ChapterMark name={chapterName} size="xs" />{chapterName}</Link> : `${members.length} on the team`}
            actions={canManage ? <AddMembersDialog teamId={team.id} people={options.people} existingIds={members.map((m) => m.user.id)} /> : null}
          />
          <CardContent className="space-y-1 pt-0">
            {members.length ? (
              members.map((m) => (
                <div key={m.assignmentId} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-hover">
                  <Avatar user={m.user} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/u/${m.user.handle ?? m.user.id}`} className="block truncate py-1 text-sm font-semibold hover:text-primary-text touch:py-2.5">
                      {fullName(m.user)}
                    </Link>
                    <div className="truncate text-xs text-ink-muted">{m.user.headline ?? (m.user.handle ? `@${m.user.handle}` : "")}</div>
                  </div>
                  {m.role === "lead" ? (
                    <Badge color="cyan" size="xs">
                      Lead
                    </Badge>
                  ) : null}
                  {canManage ? (
                    <div className="flex">
                      <ToggleLeadButton assignmentId={m.assignmentId} isLead={m.role === "lead"} />
                      <RemoveRoleButton assignmentId={m.assignmentId} label="Remove from team" confirm={`Remove ${fullName(m.user)} from ${team.name}?`} />
                    </div>
                  ) : null}
                </div>
              ))
            ) : (
              <p className="px-2 py-4 text-sm text-ink-secondary">No members yet. {canManage ? "Add people from the branch." : ""}</p>
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-2">
          <Section
            title="Team board"
            actions={
              canAddTasks ? (
                <TaskDialog
                  branchId={branch.id}
                  options={options}
                  defaults={{ teamId: team.id, eventId }}
                  trigger={{ size: "sm", label: <><Plus /> Add task</> }}
                />
              ) : null
            }
          >
            <Board rows={boardRows} branchId={branch.id} options={options} canCreate={canAddTasks} defaults={{ teamId: team.id, eventId }} />
          </Section>
        </div>
      </div>
    </>
  );
}
