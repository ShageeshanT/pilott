"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { createTask, deleteTask, updateTask } from "@/actions/tasks";
import type { Task } from "@/db/schema";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { AsOpened } from "@/components/ui/as-opened";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog, DialogContent, DialogFooter, DialogOpener, type Opener } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS, TASK_STATUS_ORDER } from "@/lib/constants";
import { taskValues } from "@/lib/form-values";
import { fullName } from "@/lib/utils";

export type TaskOptions = {
  events: { id: string; title: string }[];
  teams: { id: string; name: string }[];
  people: { id: string; firstName: string; lastName: string }[];
};

/**
 * The value a list no longer offers: an event that has been reported, someone who left the branch. Without
 * it the box would show "None", and saving anything else would quietly take the task off that event.
 */
function StillSet({ id, offered, name }: { id?: string | null; offered: { id: string }[]; name: string }) {
  return id && !offered.some((o) => o.id === id) ? <option value={id}>{name}</option> : null;
}

export function TaskDialog({
  branchId,
  options,
  defaults,
  task,
  names,
  trigger,
  canDelete,
}: {
  branchId: string;
  options: TaskOptions;
  defaults?: { eventId?: string | null; teamId?: string | null; assigneeUserId?: string | null; status?: Task["status"] };
  task?: Task;
  /** What the task is set to now, for a value its list no longer has. */
  names?: { event?: string | null; team?: string | null; person?: string | null };
  trigger: Opener;
  canDelete?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const t = task;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogOpener {...trigger} />
      <DialogContent title={t ? "Edit task" : "New task"} description={t ? undefined : "Keep it small enough to finish in a sitting."} size="lg">
        <ActionForm key={String(open)} action={t ? updateTask : createTask} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="branchId" value={branchId} />
          {t ? <input type="hidden" name="taskId" value={t.id} /> : null}
          {t ? <AsOpened values={taskValues(t)} /> : null}
          <FormError />
          <Field name="title" label="What needs to happen?">
            <Input defaultValue={t?.title ?? ""} required autoFocus placeholder="Book the bus, print certificates, email the speaker…" />
          </Field>
          <Field name="description" label="Details" optional>
            <Textarea defaultValue={t?.description ?? ""} rows={3} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field name="status" label="Column">
              <Select defaultValue={t?.status ?? defaults?.status ?? "todo"}>
                {TASK_STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field name="priority" label="Priority">
              <Select defaultValue={t?.priority ?? "medium"}>
                {(Object.keys(TASK_PRIORITY_LABELS) as (keyof typeof TASK_PRIORITY_LABELS)[]).map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field name="dueDate" label="Due" optional>
              <Input type="date" defaultValue={t?.dueDate ?? ""} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field name="assigneeUserId" label="Who" optional>
              <Select defaultValue={t?.assigneeUserId ?? defaults?.assigneeUserId ?? ""}>
                <option value="">Unassigned</option>
                <StillSet id={t?.assigneeUserId} offered={options.people} name={`${names?.person ?? "Someone"} (left the branch)`} />
                {options.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fullName(p)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field name="eventId" label="Event" optional>
              <Select defaultValue={t?.eventId ?? defaults?.eventId ?? ""}>
                <option value="">None</option>
                <StillSet id={t?.eventId} offered={options.events} name={names?.event ?? "The event it is on"} />
                {options.events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
              </Select>
            </Field>
            <Field name="teamId" label="Team" optional>
              <Select defaultValue={t?.teamId ?? defaults?.teamId ?? ""}>
                <option value="">None</option>
                <StillSet id={t?.teamId} offered={options.teams} name={names?.team ?? "The team it is on"} />
                {options.teams.map((tm) => (
                  <option key={tm.id} value={tm.id}>
                    {tm.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <DialogFooter className="justify-between">
            <div>
              {t && canDelete ? (
                <ConfirmButton action={deleteTask} payload={{ taskId: t.id }} confirm="Delete this task?" variant="ghost" className="text-danger-dark" onDone={() => setOpen(false)}>
                  <Trash2 /> Delete
                </ConfirmButton>
              ) : null}
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <SubmitButton pendingText="Saving…">{t ? "Save" : "Add task"}</SubmitButton>
            </div>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
