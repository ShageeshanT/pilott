import { eventOptions } from "./events";
import { branchPeopleOptions } from "./people";
import { teamOptions } from "./teams";
import type { TaskOptions } from "@/components/features/task-dialog";

/** Select options for task / event / team dialogs in one go. */
export async function branchOptions(branchId: string): Promise<TaskOptions & { people: Awaited<ReturnType<typeof branchPeopleOptions>>; teamsFull: Awaited<ReturnType<typeof teamOptions>> }> {
  const [events, teams, people] = await Promise.all([eventOptions(branchId), teamOptions(branchId), branchPeopleOptions(branchId)]);
  return {
    events: events.map((e) => ({ id: e.id, title: e.title })),
    teams: teams.map((t) => ({ id: t.id, name: t.name })),
    teamsFull: teams,
    people,
  };
}
