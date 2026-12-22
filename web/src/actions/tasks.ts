"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { events, taskPriorityEnum, tasks, taskStatusEnum, teams } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, fromZod, idOf, SIGNED_OUT, str, succeed, type ActionState } from "@/lib/action-state";
import { TASK_STATUS_LABELS } from "@/lib/constants";
import { keepOthers, mergeNote, taskValues } from "@/lib/form-values";
import { inBranch } from "@/lib/membership";
import { notify } from "@/lib/notify";
import { canContribute, canEditTask, canManageBranch } from "@/lib/permissions";
import { parseSriLanka } from "@/lib/time";
import { formatDay } from "@/lib/utils";

const taskSchema = z.object({
  title: z.string().min(2, "Give the task a title").max(200),
  description: z.string().max(4000).optional().or(z.literal("")),
  eventId: z.string().uuid().optional().or(z.literal("")),
  teamId: z.string().uuid().optional().or(z.literal("")),
  assigneeUserId: z.string().uuid().optional().or(z.literal("")),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date").refine((v) => !!parseSriLanka(v), "Not a real date").optional().or(z.literal("")),
  priority: z.enum(taskPriorityEnum.enumValues),
  status: z.enum(taskStatusEnum.enumValues).optional(),
});

function readTask(fd: FormData) {
  return taskSchema.safeParse({
    title: str(fd, "title"),
    description: str(fd, "description"),
    eventId: idOf(fd, "eventId"),
    teamId: idOf(fd, "teamId"),
    assigneeUserId: idOf(fd, "assigneeUserId"),
    dueDate: str(fd, "dueDate"),
    priority: str(fd, "priority") || "medium",
    status: str(fd, "status") || undefined,
  });
}

function taskNote(branchId: string, title: string, dueDate: string | null) {
  return { branchId, kind: "task" as const, title: `New task: ${title}`, body: dueDate ? `Due ${formatDay(dueDate, "d MMM")}` : null, path: "/board?mine=1" };
}

async function validateLinks(branchId: string, eventId: string | null, teamId: string | null, assigneeId: string | null) {
  const db = await getDb();
  if (eventId) {
    const [ev] = await db.select({ id: events.id }).from(events).where(and(eq(events.id, eventId), eq(events.branchId, branchId))).limit(1);
    if (!ev) return "Event not found.";
  }
  if (teamId) {
    const [t] = await db.select({ id: teams.id }).from(teams).where(and(eq(teams.id, teamId), eq(teams.branchId, branchId))).limit(1);
    if (!t) return "Team not found.";
  }
  if (assigneeId && !(await inBranch(db, assigneeId, branchId))) return "That person is not part of this branch.";
  return null;
}

export async function createTask(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const branchId = idOf(fd, "branchId");
  if (!canContribute(me, branchId) && !canManageBranch(me, branchId)) return fail("Join a team first to add tasks.");
  const parsed = readTask(fd);
  if (!parsed.success) return fromZod(parsed.error);
  const t = parsed.data;
  const eventId = t.eventId || null;
  const teamId = t.teamId || null;
  const linkError = await validateLinks(branchId, eventId, teamId, t.assigneeUserId || null);
  if (linkError) return fail(linkError);

  const db = await getDb();
  const [task] = await db
    .insert(tasks)
    .values({
      branchId,
      eventId,
      teamId,
      title: t.title,
      description: t.description || null,
      status: t.status ?? "todo",
      priority: t.priority,
      assigneeUserId: t.assigneeUserId || null,
      dueDate: t.dueDate || null,
      createdById: me.id,
    })
    .returning({ id: tasks.id });
  await notify(db, [t.assigneeUserId], taskNote(branchId, t.title, t.dueDate || null), me.id);
  revalidatePath("/", "layout");
  return succeed("Task added.", { taskId: task.id });
}

export async function updateTask(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const taskId = idOf(fd, "taskId");
  const db = await getDb();
  const [row] = await db
    .select({ task: tasks, eventLeadId: events.leadUserId })
    .from(tasks)
    .leftJoin(events, eq(events.id, tasks.eventId))
    .where(eq(tasks.id, taskId))
    .limit(1);
  if (!row) return fail("Task not found.");
  if (!canEditTask(me, row.task, row.eventLeadId)) return fail("Not allowed.");
  const merged = keepOthers(fd, taskValues(row.task));
  const parsed = readTask(fd);
  if (!parsed.success) return fromZod(parsed.error);
  const t = parsed.data;
  const eventId = t.eventId || null;
  const teamId = t.teamId || null;
  const linkError = await validateLinks(row.task.branchId, eventId, teamId, t.assigneeUserId && t.assigneeUserId !== row.task.assigneeUserId ? t.assigneeUserId : null);
  if (linkError) return fail(linkError);
  const status = t.status ?? row.task.status;
  await db
    .update(tasks)
    .set({
      title: t.title,
      description: t.description || null,
      eventId,
      teamId,
      status,
      priority: t.priority,
      assigneeUserId: t.assigneeUserId || null,
      dueDate: t.dueDate || null,
      completedAt: status === "done" ? (row.task.completedAt ?? new Date()) : null,
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, taskId));
  if (t.assigneeUserId && t.assigneeUserId !== row.task.assigneeUserId) await notify(db, [t.assigneeUserId], taskNote(row.task.branchId, t.title, t.dueDate || null), me.id);
  revalidatePath("/", "layout");
  return succeed(["Task updated.", mergeNote(merged, { status: "column", dueDate: "due date", assigneeUserId: "person", eventId: "event", teamId: "team", description: "details" })].filter(Boolean).join(" "));
}

export async function moveTask(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const taskId = idOf(fd, "taskId");
  const status = str(fd, "status");
  if (!(taskStatusEnum.enumValues as string[]).includes(status)) return fail("Unknown status.");
  const next = status as (typeof taskStatusEnum.enumValues)[number];
  const db = await getDb();
  const [row] = await db
    .select({ task: tasks, eventLeadId: events.leadUserId })
    .from(tasks)
    .leftJoin(events, eq(events.id, tasks.eventId))
    .where(eq(tasks.id, taskId))
    .limit(1);
  if (!row) return fail("Task not found.");
  if (!canEditTask(me, row.task, row.eventLeadId)) return fail("Not allowed.");
  await db
    .update(tasks)
    .set({ status: next, completedAt: next === "done" ? new Date() : null, updatedAt: new Date() })
    .where(eq(tasks.id, taskId));
  revalidatePath("/", "layout");
  return succeed(`Moved to ${TASK_STATUS_LABELS[next]}.`);
}

export async function deleteTask(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return fail(SIGNED_OUT);
  const taskId = idOf(fd, "taskId");
  const db = await getDb();
  const [row] = await db
    .select({ task: tasks, eventLeadId: events.leadUserId })
    .from(tasks)
    .leftJoin(events, eq(events.id, tasks.eventId))
    .where(eq(tasks.id, taskId))
    .limit(1);
  if (!row) return fail("Task not found.");
  if (!canEditTask(me, row.task, row.eventLeadId)) return fail("Not allowed.");
  await db.delete(tasks).where(eq(tasks.id, taskId));
  revalidatePath("/", "layout");
  return succeed("Task deleted.");
}
