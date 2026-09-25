"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { createTask, deleteTask, updateTask } from "@/actions/tasks";
import type { Task } from "@/db/schema";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS, TASK_STATUS_ORDER } from "@/lib/constants";
import { fullName } from "@/lib/utils";

export type TaskOptions = {
  events: { id: string; title: string }[];
  teams: { id: string; name: string }[];
  people: { id: string; firstName: string; lastName: string }[];
};

export function TaskDialog({
  branchId,
  options,
  defaults,
  task,
  trigger,
  canDelete,
}: {
  branchId: string;
  options: TaskOptions;
  defaults?: { eventId?: string | null; teamId?: string | null; assigneeUserId?: string | null; status?: Task["status"] };
  task?: Task;
  trigger: React.ReactNode;
  canDelete?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const t = task;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={t ? "Edit task" : "New task"} description={t ? undefined : "Keep it small enough to finish in a sitting."} size="lg">
        <ActionForm key={String(open)} action={t ? updateTask : createTask} className="space-y-4" onSuccess={() => setOpen(false)}>
          <input type="hidden" name="branchId" value={branchId} />
          {t ? <input type="hidden" name="taskId" value={t.id} /> : null}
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
