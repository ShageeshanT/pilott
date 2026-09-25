"use client";

import * as React from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { moveTask } from "@/actions/tasks";
import type { TaskRow } from "@/data/tasks";
import type { TaskStatus } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { TASK_STATUS_LABELS, TASK_STATUS_ORDER } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { TaskCard } from "./task-card";
import { TaskDialog, type TaskOptions } from "./task-dialog";

export type BoardRow = TaskRow & { editable: boolean };

const DOT: Record<TaskStatus, string> = { todo: "bg-zinc-400", in_progress: "bg-brand-blue", done: "bg-emerald-500" };
const HINT: Record<TaskStatus, string> = { todo: "Drop here to reset", in_progress: "Drop here to start", done: "Drop here to finish" };

/**
 * Three fixed columns. Cards can be dragged between columns (optimistic), or moved with the
 * arrow buttons on touch devices and keyboards.
 */
export function Board({
  rows,
  branchId,
  options,
  canCreate,
  defaults,
}: {
  rows: BoardRow[];
  branchId: string;
  options: TaskOptions;
  canCreate: boolean;
  defaults?: { eventId?: string | null; teamId?: string | null };
}) {
  // Local copy for optimistic moves; resynced whenever the server sends new rows.
  const [local, setLocal] = React.useState(rows);
  const [seen, setSeen] = React.useState(rows);
  if (seen !== rows) {
    setSeen(rows);
    setLocal(rows);
  }
  const [dragging, setDragging] = React.useState<string | null>(null);
  const [over, setOver] = React.useState<TaskStatus | null>(null);

  const setStatus = (id: string, status: TaskStatus) =>
    setLocal((list) => list.map((r) => (r.task.id === id ? { ...r, task: { ...r.task, status } } : r)));

  async function drop(status: TaskStatus) {
    const id = dragging;
    setDragging(null);
    setOver(null);
    if (!id) return;
    const row = local.find((r) => r.task.id === id);
    if (!row || row.task.status === status) return;
    if (!row.editable) {
      toast.error("You can only move tasks assigned to you or created by you.");
      return;
    }
    const before = row.task.status;
    setStatus(id, status);
    const fd = new FormData();
    fd.set("taskId", id);
    fd.set("status", status);
    const res = await moveTask(fd);
    if (res?.ok) toast.success(res.message);
    else {
      setStatus(id, before);
      toast.error(res?.error ?? "Could not move the task");
    }
  }

  return (
    <div className="grid gap-3 md:grid-cols-3">
      {TASK_STATUS_ORDER.map((status) => {
        const cards = local.filter((r) => r.task.status === status);
        const active = over === status && dragging !== null;
        return (
          <section
            key={status}
            className={cn(
              "flex min-h-56 flex-col rounded-[var(--radius-card)] border bg-canvas/70 transition-colors duration-150",
              active ? "border-primary bg-primary-soft" : "border-line",
            )}
            onDragOver={(e) => {
              e.preventDefault();
              if (over !== status) setOver(status);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver((o) => (o === status ? null : o));
            }}
            onDrop={(e) => {
              e.preventDefault();
              void drop(status);
            }}
          >
            <header className="flex items-center gap-2 px-3 py-2.5">
              <span className={cn("size-2 rounded-full", DOT[status])} />
              <h3 className="text-[13px] font-semibold">{TASK_STATUS_LABELS[status]}</h3>
              <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-muted ring-1 ring-line">{cards.length}</span>
              {canCreate ? (
                <TaskDialog
                  branchId={branchId}
                  options={options}
                  defaults={{ ...defaults, status }}
                  trigger={
                    <Button variant="ghost" size="icon-xs" className="ml-auto" aria-label={`Add task to ${TASK_STATUS_LABELS[status]}`}>
                      <Plus />
                    </Button>
                  }
                />
              ) : null}
            </header>
            <div className="scrollbar-thin flex-1 space-y-2 overflow-y-auto px-2 pb-2.5">
              {cards.map((r) => (
                <div
                  key={r.task.id}
                  draggable={r.editable}
                  onDragStart={(e) => {
                    setDragging(r.task.id);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", r.task.id);
                  }}
                  onDragEnd={() => {
                    setDragging(null);
                    setOver(null);
                  }}
                >
                  <TaskCard row={r} branchId={branchId} options={options} canEdit={r.editable} draggable={r.editable} ghost={dragging === r.task.id} onMoved={(to) => setStatus(r.task.id, to)} />
                </div>
              ))}
              {cards.length === 0 ? (
                <div className={cn("flex h-24 items-center justify-center rounded-2xl border border-dashed text-xs font-medium", active ? "border-primary text-primary-text" : "border-line-strong text-ink-muted")}>
                  {dragging ? HINT[status] : "Nothing here"}
                </div>
              ) : active ? (
                <div className="flex h-12 items-center justify-center rounded-2xl border border-dashed border-primary text-xs font-medium text-primary-text">{HINT[status]}</div>
              ) : null}
            </div>
          </section>
        );
      })}
    </div>
  );
}
