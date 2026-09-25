import Link from "next/link";
import { CalendarDays, UsersRound } from "lucide-react";
import { listBranchChapters } from "@/data/chapters";
import { branchPeopleOptions } from "@/data/people";
import { listTeams } from "@/data/teams";
import { AvatarStack } from "@/components/ui/avatar";
import { Badge, chipClass } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader, Section } from "@/components/ui/page-header";
import { TeamDialog } from "@/components/features/team-dialogs";
import { getBranchContext } from "@/lib/branch-context";
import type { ChipColor } from "@/lib/constants";
import { chapterShort, cn, pluralize } from "@/lib/utils";

export default async function TeamsPage({ params }: PageProps<"/b/[slug]/teams">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  const { branch, base } = ctx;
  const [teams, chapters, people] = await Promise.all([
    listTeams(branch.id),
    ctx.isManager ? listBranchChapters(branch.id) : Promise.resolve([]),
    ctx.isManager ? branchPeopleOptions(branch.id) : Promise.resolve([]),
  ]);
  const standing = teams.filter((t) => t.team.kind === "standing");
  const ocs = teams.filter((t) => t.team.kind === "event");

  const grid = (rows: typeof teams) => (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map((t, i) => (
        <Link key={t.team.id} href={`${base}/teams/${t.team.id}`} className={cn("card-hover flex flex-col rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-card)] animate-fade-up", `stagger-${Math.min(i, 8)}`)}>
          <div className="flex items-start gap-3">
            <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", chipClass(t.team.color as ChipColor))}>
              {t.team.kind === "event" ? <CalendarDays className="size-4" /> : <UsersRound className="size-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-[14px] font-semibold leading-snug">{t.team.name}</h3>
              <div className="mt-0.5 text-xs text-ink-muted">
                {t.team.kind === "event" ? "Organizing committee" : "Standing team"}
                {t.chapterName ? ` · ${chapterShort(t.chapterName)}` : ""}
              </div>
            </div>
            {t.openTasks ? (
              <Badge color="amber" size="xs">
                {t.openTasks} open
              </Badge>
            ) : null}
          </div>
          {t.team.description ? <p className="mt-3 line-clamp-2 text-sm text-ink-secondary">{t.team.description}</p> : null}
          {t.eventTitle ? <p className="mt-3 truncate text-xs text-ink-muted">Organizing: {t.eventTitle}</p> : null}
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
            {t.members.length ? <AvatarStack users={t.members.map((m) => m.user)} /> : <span className="text-xs text-ink-muted">No members yet</span>}
            <span className="text-xs font-medium text-ink-muted">{pluralize(t.members.length, "member")}</span>
          </div>
        </Link>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader
        eyebrow={branch.name}
        title="Teams"
        description="Standing teams run the branch year-round. Each event also gets its own organizing committee."
        actions={
          ctx.isManager ? (
            <TeamDialog branchId={branch.id} branchSlug={branch.slug} chapters={chapters.map((c) => ({ id: c.chapter.id, name: c.chapter.name }))} people={people} />
          ) : null
        }
      />

      <div className="space-y-8">
        <Section title="Standing teams" description="Finance, Program, Publicity, Membership… the teams the ExCom works through.">
          {standing.length ? (
            grid(standing)
          ) : (
            <Card>
              <EmptyState icon={<UsersRound />} title="No standing teams yet" description={ctx.isManager ? "Create the first team above." : "Officers will set up the teams."} />
            </Card>
          )}
        </Section>
        <Section title="Organizing committees" description="Created automatically with each event.">
          {ocs.length ? (
            grid(ocs)
          ) : (
            <Card>
              <EmptyState icon={<CalendarDays />} title="No organizing committees yet" description="Propose an event and its OC appears here." />
            </Card>
          )}
        </Section>
      </div>
    </>
  );
}

export const metadata = { title: "Teams" };
