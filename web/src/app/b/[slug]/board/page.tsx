import { Plus } from "lucide-react";
import { branchOptions } from "@/data/options";
import { listTasks } from "@/data/tasks";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Board } from "@/components/features/board";
import { TaskDialog } from "@/components/features/task-dialog";
import { TaskFilters } from "@/components/features/task-filters";
import { getBranchContext } from "@/lib/branch-context";
import { canEditTask } from "@/lib/permissions";

export default async function BoardPage({ params, searchParams }: PageProps<"/b/[slug]/board">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const { branch, base, user } = ctx;
  const eventId = typeof sp.event === "string" && sp.event ? sp.event : null;
  const teamId = typeof sp.team === "string" && sp.team ? sp.team : null;
  const mine = sp.mine === "1";
  const [rows, options] = await Promise.all([
    listTasks(branch.id, { status: "all", eventId, teamId, assigneeId: mine ? user.id : null }),
    branchOptions(branch.id),
  ]);
  const boardRows = rows.map((r) => ({ ...r, editable: canEditTask(user, r.task, r.eventLeadId) }));
  const open = rows.filter((r) => r.task.status !== "done").length;

  return (
    <>
      <PageHeader
        eyebrow="Tasks"
        title="Board"
        description={`${open} open · drag cards between columns, or use the arrows.`}
        actions={
          ctx.canContribute ? (
            <TaskDialog
              branchId={branch.id}
              options={options}
              defaults={{ eventId, teamId }}
              trigger={
                <Button variant="gradient" pill>
                  <Plus /> New task
                </Button>
              }
            />
          ) : null
        }
      />
      <TaskFilters base={base} events={options.events} teams={options.teams} view="board" />
      <Board rows={boardRows} branchId={branch.id} options={options} canCreate={ctx.canContribute} defaults={{ eventId, teamId }} />
    </>
  );
}

export const metadata = { title: "Tasks" };
