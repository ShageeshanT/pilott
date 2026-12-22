import { CalendarClock, Clock, Users } from "lucide-react";
import { joinDeadline, placeTotals, type Place } from "@/lib/event-places";
import { cn, pluralize } from "@/lib/utils";

/** How much of something is filled, as a short bar. The number beside it says the same in words. */
export function FillBar({ value, max, className }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <span aria-hidden className={cn("block h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-line-strong", className)}>
      <span className={cn("block h-full rounded-full", pct === 100 ? "bg-success" : "bg-primary")} style={{ width: `${pct}%` }} />
    </span>
  );
}

/** What someone weighs up before joining: places filled, jobs still open, time needed, last day to ask. */
export function JoinFacts({ places, people, estimatedHours, joinBy, className }: { places: Place[]; people: number; estimatedHours: number | null; joinBy: string | null; className?: string }) {
  const { needed, filled } = placeTotals(places);
  const wanted = places.filter((p) => p.left > 0);
  const deadline = joinDeadline(joinBy);
  return (
    <div className={cn("space-y-1.5 text-[12.5px] text-ink-secondary [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-ink-muted", className)}>
      {places.length ? (
        <>
          <p className="flex items-center gap-2 tabular-nums">
            <FillBar value={filled} max={needed} />
            {filled} of {pluralize(needed, "place")} filled
          </p>
          {wanted.length ? (
            <p className="line-clamp-2 break-words">
              Needs {wanted.slice(0, 3).map((p) => `${p.role} (${p.left})`).join(", ")}
              {wanted.length > 3 ? ` and ${wanted.length - 3} more` : ""}
            </p>
          ) : null}
        </>
      ) : (
        <p className="flex items-center gap-1.5 tabular-nums">
          <Users /> {people ? `${pluralize(people, "person", "people")} on it` : "Nobody on it yet"}
        </p>
      )}
      {estimatedHours || deadline ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {estimatedHours ? (
            <span className="inline-flex items-center gap-1.5">
              <Clock /> About {pluralize(estimatedHours, "hour")}
            </span>
          ) : null}
          {deadline ? (
            <span className={cn("inline-flex items-center gap-1.5", deadline.soon && "font-semibold text-warning-dark [&_svg]:text-current")}>
              <CalendarClock /> {deadline.text}
            </span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

/** Every job an event needs, one line each, with the places left. */
export function PlacesList({ places, className }: { places: Place[]; className?: string }) {
  return (
    <ul className={cn("divide-y divide-line", className)}>
      {places.map((p) => (
        <li key={p.role} className="flex items-center gap-3 py-2 text-[13px]">
          <span className="min-w-0 flex-1 break-words font-medium">{p.role}</span>
          <FillBar value={p.taken} max={p.slots} className="max-sm:hidden" />
          <span className={cn("shrink-0 tabular-nums sm:w-24 sm:text-right", p.left ? "text-ink-secondary" : "text-ink-muted")}>{p.left ? `${p.left} of ${p.slots} left` : "Full"}</span>
        </li>
      ))}
    </ul>
  );
}
