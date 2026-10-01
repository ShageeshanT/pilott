"use client";

import * as React from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { createTask, moveTask } from "@/actions/tasks";
import type { TaskRow } from "@/data/tasks";
import type { TaskStatus } from "@/db/schema";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { TASK_STATUS_LABELS, TASK_STATUS_ORDER } from "@/lib/constants";
import { cn, fullName } from "@/lib/utils";
import { TaskCard } from "./task-card";
import { TaskDialog, type TaskOptions } from "./task-dialog";

export type BoardRow = TaskRow & { editable: boolean };

const DOT: Record<TaskStatus, string> = { todo: "bg-ink-muted", in_progress: "bg-primary-text", done: "bg-success" };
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
              "flex min-h-56 flex-col rounded-[var(--radius-card)] border transition-colors duration-200",
              active ? "border-primary-text bg-primary-soft" : "border-line bg-canvas",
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
            <header className="flex items-center gap-2 border-b border-line px-3 py-2">
              <span className={cn("size-1.5", DOT[status])} />
              <h3 className="label-mono text-ink-secondary">{TASK_STATUS_LABELS[status]}</h3>
              <span className="font-mono text-[10.5px] tabular-nums text-ink-muted">{String(cards.length).padStart(2, "0")}</span>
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
            <div className="scrollbar-thin flex-1 space-y-2 overflow-y-auto p-2">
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
                <div className={cn("hatch-soft flex h-24 items-center justify-center rounded-[var(--radius-card)] border border-dashed text-xs font-medium", active ? "border-primary-text text-primary-text" : "border-line-strong text-ink-muted")}>
                  {dragging ? HINT[status] : "Nothing here"}
                </div>
              ) : active ? (
                <div className="hatch flex h-12 items-center justify-center rounded-[var(--radius-card)] border border-dashed border-primary-text text-xs font-medium text-primary-text">{HINT[status]}</div>
              ) : null}
            </div>
            {canCreate ? <ColumnComposer branchId={branchId} status={status} defaults={defaults} people={options.people} /> : null}
          </section>
        );
      })}
    </div>
  );
}

/** Title, Enter, done. The column's + button still opens the full dialog for due dates and notes. */
function ColumnComposer({
  branchId,
  status,
  defaults,
  people,
}: {
  branchId: string;
  status: TaskStatus;
  defaults?: { eventId?: string | null; teamId?: string | null };
  people: TaskOptions["people"];
}) {
  const box = React.useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className="border-t border-line p-2">
      <ActionForm
        action={createTask}
        resetOnSuccess
        className="flex items-center gap-1.5"
        onSuccess={() => box.current?.querySelector<HTMLInputElement>("input[name=title]")?.focus()}
      >
        <input type="hidden" name="branchId" value={branchId} />
        <input type="hidden" name="status" value={status} />
        <input type="hidden" name="priority" value="medium" />
        {defaults?.eventId ? <input type="hidden" name="eventId" value={defaults.eventId} /> : null}
        {defaults?.teamId ? <input type="hidden" name="teamId" value={defaults.teamId} /> : null}
        <Input name="title" required minLength={2} maxLength={200} placeholder="Add a task" aria-label={`Add a task to ${TASK_STATUS_LABELS[status]}`} className="h-8" />
        {people.length ? (
          <div className="w-28 shrink-0">
            <Select name="assigneeUserId" defaultValue="" aria-label="Assign to" className="h-8 text-[12px]">
              <option value="">Anyone</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {fullName(p)}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
        <SubmitButton size="icon-sm" aria-label="Add task" pendingText="">
          <Plus />
        </SubmitButton>
      </ActionForm>
    </div>
  );
}
