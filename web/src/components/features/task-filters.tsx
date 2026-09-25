"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { KanbanSquare, List, User } from "lucide-react";
import { Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Filter bar shared by the board and the list view. Changes apply immediately (no Apply button). */
export function TaskFilters({
  base,
  events,
  teams,
  view,
  showStatus,
}: {
  base: string;
  events: { id: string; title: string }[];
  teams: { id: string; name: string }[];
  view: "board" | "list";
  showStatus?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.push(`${pathname}?${next.toString()}`);
  };
  const query = params.toString();
  const mine = params.get("mine") === "1";

  return (
    <div className="mb-5 flex flex-wrap items-center gap-2 animate-fade-up">
      <div className="inline-flex rounded-full border border-line bg-surface p-1 shadow-[var(--shadow-card)]">
        <Link href={`${base}/board${query ? `?${query}` : ""}`} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors", view === "board" ? "bg-ink text-white" : "text-ink-secondary hover:bg-hover")}>
          <KanbanSquare className="size-3.5" /> Board
        </Link>
        <Link href={`${base}/backlog${query ? `?${query}` : ""}`} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors", view === "list" ? "bg-ink text-white" : "text-ink-secondary hover:bg-hover")}>
          <List className="size-3.5" /> List
        </Link>
      </div>
      <button
        type="button"
        onClick={() => set("mine", mine ? "" : "1")}
        className={cn("inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors", mine ? "border-primary bg-primary-bg text-primary-text" : "border-line bg-surface text-ink-secondary hover:bg-hover")}
        aria-pressed={mine}
      >
        <User className="size-3.5" /> Only mine
      </button>
      <div className="w-52">
        <Select value={params.get("event") ?? ""} onChange={(e) => set("event", e.target.value)} className="h-10 rounded-full" aria-label="Filter by event">
          <option value="">All events</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </Select>
      </div>
      <div className="w-44">
        <Select value={params.get("team") ?? ""} onChange={(e) => set("team", e.target.value)} className="h-10 rounded-full" aria-label="Filter by team">
          <option value="">All teams</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </Select>
      </div>
      {showStatus ? (
        <div className="w-36">
          <Select value={params.get("status") ?? "open"} onChange={(e) => set("status", e.target.value)} className="h-10 rounded-full" aria-label="Filter by status">
            <option value="open">Open</option>
            <option value="todo">To do</option>
            <option value="in_progress">Doing</option>
            <option value="done">Done</option>
            <option value="all">All</option>
          </Select>
        </div>
      ) : null}
    </div>
  );
}
