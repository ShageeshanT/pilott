import { ListTodo, Plus } from "lucide-react";
import { branchOptions } from "@/data/options";
import { listTasks } from "@/data/tasks";
import type { TaskStatus } from "@/db/schema";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { MoveButtons } from "@/components/features/task-card";
import { TaskDialog } from "@/components/features/task-dialog";
import { TaskFilters } from "@/components/features/task-filters";
import { redirect } from "next/navigation";
import { getBranchContext } from "@/lib/branch-context";
import { TASK_PRIORITY_COLORS, TASK_PRIORITY_LABELS, TASK_STATUS_COLORS, TASK_STATUS_LABELS, type ChipColor } from "@/lib/constants";
import { canEditTask } from "@/lib/permissions";
import { cn, dueLabel, fullName } from "@/lib/utils";

const STATUS_FILTERS = ["open", "todo", "in_progress", "done", "all"] as const;

export default async function BacklogPage({ params, searchParams }: PageProps<"/b/[slug]/backlog">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const { branch, base, user } = ctx;
  if (ctx.volunteerOnly) redirect(base);
  const status = (STATUS_FILTERS as readonly string[]).includes(String(sp.status)) ? (sp.status as (typeof STATUS_FILTERS)[number]) : "open";
  const eventId = typeof sp.event === "string" && sp.event ? sp.event : null;
  const teamId = typeof sp.team === "string" && sp.team ? sp.team : null;
  const mine = sp.mine === "1";

  const [rows, options] = await Promise.all([
    listTasks(branch.id, { status: status as TaskStatus | "open" | "all", eventId, teamId, assigneeId: mine ? user.id : null }),
    branchOptions(branch.id),
  ]);

  return (
    <>
      <PageHeader
        title="Tasks"
        actions={
          ctx.canContribute ? (
            <TaskDialog
              branchId={branch.id}
              options={options}
              defaults={{ eventId, teamId }}
              trigger={
                <Button variant="gradient">
                  <Plus /> New task
                </Button>
              }
            />
          ) : null
        }
      />
      <TaskFilters base={base} events={options.events} teams={options.teams} view="list" showStatus />

      <Card>
        {rows.length ? (
          <Table>
            <THead>
              <TR>
                <TH>Task</TH>
                <TH>Column</TH>
                <TH>Priority</TH>
                <TH>Who</TH>
                <TH>Event / team</TH>
                <TH>Due</TH>
                <TH className="text-right">Move</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((row) => {
                const { task, assignee, eventTitle, teamName, teamColor } = row;
                const editable = canEditTask(user, task, row.eventLeadId);
                const due = dueLabel(task.dueDate);
                return (
                  <TR key={task.id}>
                    <TD className="max-w-[20rem]">
                      {editable ? (
                        <TaskDialog
                          branchId={branch.id}
                          options={options}
                          task={task}
                          canDelete
                          trigger={
                            <button type="button" className={cn("block max-w-full truncate text-left font-semibold hover:text-primary-text", task.status === "done" && "line-through text-ink-muted")} title={task.title}>
                              {task.title}
                            </button>
                          }
                        />
                      ) : (
                        <span className={cn("block truncate font-semibold", task.status === "done" && "line-through text-ink-muted")} title={task.title}>{task.title}</span>
                      )}
                      {task.description ? <div className="truncate text-xs text-ink-muted">{task.description}</div> : null}
                    </TD>
                    <TD>
                      <Badge color={TASK_STATUS_COLORS[task.status]} dot>
                        {TASK_STATUS_LABELS[task.status]}
                      </Badge>
                    </TD>
                    <TD>
                      <Badge color={TASK_PRIORITY_COLORS[task.priority]}>{TASK_PRIORITY_LABELS[task.priority]}</Badge>
                    </TD>
                    <TD>
                      {assignee ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Avatar user={assignee} size="xs" /> {fullName(assignee)}
                        </span>
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </TD>
                    <TD>
                      <div className="flex gap-1">
                        {eventTitle ? (
                          <Badge color="zinc" className="max-w-44" title={eventTitle}>
                            {eventTitle}
                          </Badge>
                        ) : null}
                        {teamName && !(eventTitle && teamName === `${eventTitle} OC`) ? (
                          <Badge color={(teamColor as ChipColor) ?? "zinc"} className="max-w-44" title={teamName}>
                            {teamName}
                          </Badge>
                        ) : null}
                        {!eventTitle && !teamName ? <span className="text-ink-muted">—</span> : null}
                      </div>
                    </TD>
                    <TD className={cn(due?.tone === "danger" ? "font-semibold text-danger" : due?.tone === "warning" ? "font-semibold text-warning-dark" : "text-ink-muted")}>{due?.text ?? "—"}</TD>
                    <TD className="text-right">{editable ? <MoveButtons taskId={task.id} status={task.status} compact /> : null}</TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={<ListTodo />} title="No tasks match" description={ctx.canContribute ? "Add a task or change the filters." : "Tasks appear once teams start planning."} />
        )}
      </Card>
    </>
  );
}

export const metadata = { title: "Tasks" };
