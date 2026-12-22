import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn, pluralize } from "@/lib/utils";
import { STANDING_COLORS, STANDING_LABELS, standingOf } from "@/lib/year";

/** The next standing up and how many verified hours are missing, or null for someone who is at the top. */
export function nextStanding(hours: number, goal: number) {
  const now = standingOf(hours, goal);
  for (let h = hours + 1; h <= goal; h++) {
    const standing = standingOf(h, goal);
    if (standing !== now) return { standing, missing: h - hours };
  }
  return null;
}

/** The bar on its own: how far the hours are towards the goal, with a mark where Gold starts. */
export function HoursBar({ hours, goal, className }: { hours: number; goal: number; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-label="Verified hours this year"
      aria-valuemin={0}
      aria-valuemax={goal}
      aria-valuenow={Math.min(hours, goal)}
      aria-valuetext={`${hours} of ${goal} hours`}
      className={cn("relative h-2.5 overflow-hidden rounded-full bg-line-strong", className)}
    >
      {hours > 0 ? <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(2, (hours / goal) * 100))}%` }} /> : null}
      <span aria-hidden className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-surface" />
    </div>
  );
}

/** Verified hours this branch year against the goal, the standing they earn, and what the next one takes. */
export function HoursCard({ hours, pending, goal, yearLabel }: { hours: number; pending: number; goal: number; yearLabel: string }) {
  const standing = standingOf(hours, goal);
  const next = nextStanding(hours, goal);
  const gold = Math.ceil(goal / 2);
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h2 className="kicker">Verified hours in {yearLabel}</h2>
          <p className="mt-1.5 text-[2rem] font-semibold leading-none tracking-[-0.02em] tabular-nums">
            {hours} <span className="text-[15px] font-medium tracking-normal text-ink-secondary">of {pluralize(goal, "hour")}</span>
          </p>
        </div>
        <Badge color={STANDING_COLORS[standing]} size="md">
          {STANDING_LABELS[standing]}
        </Badge>
      </div>
      <HoursBar hours={hours} goal={goal} className="mt-4" />
      <div aria-hidden className="mt-1.5 grid grid-cols-2 text-[12px] tabular-nums text-ink-muted">
        <span className="translate-x-1/2 justify-self-end">{gold < goal ? `Gold ${gold}` : ""}</span>
        <span className="justify-self-end">Premier {goal}</span>
      </div>
      <p className="mt-3 text-[13.5px] text-ink-secondary">
        {next ? (
          <>
            <span className="font-semibold text-ink">{pluralize(next.missing, "more verified hour")}</span> to reach {STANDING_LABELS[next.standing]}.
          </>
        ) : (
          "You reached the branch goal for this year. Thank you!"
        )}
        {pending ? ` ${pluralize(pending, "hour")} you wrote down ${pending === 1 ? "is" : "are"} waiting for the ExCom.` : ""}
      </p>
    </Card>
  );
}
