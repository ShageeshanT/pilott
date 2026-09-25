"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, CalendarClock, Check, GripVertical, Pencil } from "lucide-react";
import { moveTask } from "@/actions/tasks";
import type { TaskRow } from "@/data/tasks";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TASK_PRIORITY_LABELS, TASK_STATUS_COLORS, TASK_STATUS_LABELS, TASK_STATUS_ORDER, type ChipColor } from "@/lib/constants";
import { cn, dueLabel, fullName } from "@/lib/utils";
import { TaskDialog, type TaskOptions } from "./task-dialog";

export function MoveButtons({
  taskId,
  status,
  compact,
  onMoved,
}: {
  taskId: string;
  status: TaskRow["task"]["status"];
  compact?: boolean;
  onMoved?: (to: TaskRow["task"]["status"]) => void;
}) {
  const [pending, start] = useTransition();
  const idx = TASK_STATUS_ORDER.indexOf(status);
  const prev = TASK_STATUS_ORDER[idx - 1];
  const next = TASK_STATUS_ORDER[idx + 1];
  function go(to: (typeof TASK_STATUS_ORDER)[number]) {
    onMoved?.(to);
    start(async () => {
      const fd = new FormData();
      fd.set("taskId", taskId);
      fd.set("status", to);
      const res = await moveTask(fd);
      if (res?.ok) toast.success(res.message);
      else toast.error(res?.error ?? "Failed");
    });
  }
  return (
    <div className={cn("flex items-center gap-0.5", pending && "opacity-50")}>
      {prev ? (
        <Button variant="ghost" size="icon-xs" onClick={() => go(prev)} disabled={pending} aria-label={`Move to ${TASK_STATUS_LABELS[prev]}`} title={`Move to ${TASK_STATUS_LABELS[prev]}`}>
          <ArrowLeft />
        </Button>
      ) : null}
      {next ? (
        <Button
          variant={next === "done" ? "secondary" : "ghost"}
          size={compact ? "icon-xs" : "sm"}
          className={next === "done" ? "bg-success-bg text-success-dark hover:bg-emerald-200" : undefined}
          onClick={() => go(next)}
          disabled={pending}
          aria-label={`Move to ${TASK_STATUS_LABELS[next]}`}
          title={`Move to ${TASK_STATUS_LABELS[next]}`}
        >
          {next === "done" ? <Check /> : <ArrowRight />}
          {!compact && next === "done" ? "Done" : null}
        </Button>
      ) : null}
    </div>
  );
}

const PRIORITY_STRIPE: Record<string, string> = {
  high: "before:bg-danger",
  medium: "before:bg-transparent",
  low: "before:bg-line-strong",
};

export function TaskCard({
  row,
  branchId,
  options,
  canEdit,
  showStatus,
  draggable,
  onMoved,
  ghost,
}: {
  row: TaskRow;
  branchId: string;
  options: TaskOptions;
  canEdit: boolean;
  showStatus?: boolean;
  draggable?: boolean;
  onMoved?: (to: TaskRow["task"]["status"]) => void;
  ghost?: boolean;
}) {
  const { task, assignee, eventTitle, teamName, teamColor } = row;
  const due = dueLabel(task.dueDate);
  const done = task.status === "done";
  // An event's own OC carries no extra information next to the event badge.
  const showTeam = !!teamName && !(eventTitle && teamName === `${eventTitle} OC`);
  return (
    <div
      className={cn(
        "group relative rounded-xl border border-line bg-surface p-3.5 pl-4 shadow-[var(--shadow-card)] transition-[box-shadow,transform,opacity] duration-200 hover:shadow-[var(--shadow-lift)]",
        "before:absolute before:bottom-3 before:left-0 before:top-3 before:w-[3px] before:rounded-r-full",
        PRIORITY_STRIPE[task.priority],
        done && "opacity-60",
        ghost && "opacity-40 scale-[0.98]",
        draggable && "cursor-grab active:cursor-grabbing",
      )}
    >
      <div className="flex items-start gap-2">
        {draggable ? <GripVertical className="mt-0.5 size-4 shrink-0 text-line-strong opacity-0 transition-opacity group-hover:opacity-100" /> : null}
        <div className="min-w-0 flex-1">
          <div className={cn("text-[13px] font-semibold leading-snug", done && "line-through text-ink-muted")}>{task.title}</div>
          {task.description ? <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">{task.description}</p> : null}
        </div>
        {canEdit ? (
          <TaskDialog
            branchId={branchId}
            options={options}
            task={task}
            canDelete
            trigger={
              <Button variant="ghost" size="icon-xs" className="-mr-1.5 -mt-1.5 opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100" aria-label="Edit task">
                <Pencil />
              </Button>
            }
          />
        ) : null}
      </div>
      {showStatus || task.priority === "high" || eventTitle || teamName || due ? (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {showStatus ? (
            <Badge color={TASK_STATUS_COLORS[task.status]} size="xs" dot>
              {TASK_STATUS_LABELS[task.status]}
            </Badge>
          ) : null}
          {task.priority === "high" ? (
            <Badge color="rose" size="xs">
              {TASK_PRIORITY_LABELS.high}
            </Badge>
          ) : null}
          {eventTitle ? (
            <Badge color="zinc" size="xs" className="max-w-44" title={eventTitle}>
              {eventTitle}
            </Badge>
          ) : null}
          {showTeam ? (
            <Badge color={(teamColor as ChipColor) ?? "zinc"} size="xs" className="max-w-40" title={teamName ?? undefined}>
              {teamName}
            </Badge>
          ) : null}
          {due ? (
            <span className={cn("inline-flex items-center gap-1 text-[11px] font-semibold", due.tone === "danger" ? "text-danger" : due.tone === "warning" ? "text-warning-dark" : "text-ink-muted")}>
              <CalendarClock className="size-3.5" /> {due.text}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="mt-2 flex items-center justify-between">
        {assignee ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
            <Avatar user={assignee} size="xs" /> {fullName(assignee)}
          </span>
        ) : (
          <span className="text-xs text-ink-muted">Unassigned</span>
        )}
        {canEdit ? <MoveButtons taskId={task.id} status={task.status} compact onMoved={onMoved} /> : null}
      </div>
    </div>
  );
}
