import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { events, tasks, teams, users, type Task, type TaskStatus } from "@/db/schema";
import { isUuid, safeId } from "@/lib/ids";
import { publicUserColumns, type PublicUser } from "./people";

export type TaskRow = {
  task: Task;
  assignee: PublicUser | null;
  eventTitle: string | null;
  eventLeadId: string | null;
  teamName: string | null;
  teamColor: string | null;
};

export type TaskFilter = {
  status?: TaskStatus | "open" | "all" | null;
  eventId?: string | null;
  teamId?: string | null;
  assigneeId?: string | null;
  q?: string | null;
};

export async function listTasks(branchId: string, filter: TaskFilter = {}): Promise<TaskRow[]> {
  const db = await getDb();
  const conds = [eq(tasks.branchId, branchId)];
  if (filter.status === "open") conds.push(ne(tasks.status, "done"));
  else if (filter.status && filter.status !== "all") conds.push(eq(tasks.status, filter.status));
  if (filter.eventId) conds.push(eq(tasks.eventId, safeId(filter.eventId)));
  if (filter.teamId) conds.push(eq(tasks.teamId, safeId(filter.teamId)));
  if (filter.assigneeId) conds.push(eq(tasks.assigneeUserId, safeId(filter.assigneeId)));
  if (filter.q) conds.push(sql`${tasks.title} ilike ${"%" + filter.q + "%"}`);

  return db
    .select({
      task: tasks,
      assignee: publicUserColumns,
      eventTitle: events.title,
      eventLeadId: events.leadUserId,
      teamName: teams.name,
      teamColor: teams.color,
    })
    .from(tasks)
    .leftJoin(users, eq(users.id, tasks.assigneeUserId))
    .leftJoin(events, eq(events.id, tasks.eventId))
    .leftJoin(teams, eq(teams.id, tasks.teamId))
    .where(and(...conds))
    .orderBy(
      sql`case ${tasks.status} when 'in_progress' then 0 when 'todo' then 1 else 2 end`,
      sql`case ${tasks.priority} when 'high' then 0 when 'medium' then 1 else 2 end`,
      sql`${tasks.dueDate} asc nulls last`,
      asc(tasks.sortOrder),
      desc(tasks.createdAt),
    );
}

export async function getTask(branchId: string, taskId: string) {
  if (!isUuid(taskId)) return null;
  const db = await getDb();
  const [row] = await db
    .select({ task: tasks, eventLeadId: events.leadUserId })
    .from(tasks)
    .leftJoin(events, eq(events.id, tasks.eventId))
    .where(and(eq(tasks.id, taskId), eq(tasks.branchId, branchId)))
    .limit(1);
  return row ?? null;
}
