import { cn, formatDate } from "@/lib/utils";

const tones = {
  // Happening: the event is being planned or is on the calendar.
  hot: "bg-primary-bg text-ink [&>span:first-child]:text-primary-text",
  // Waiting on a decision.
  warm: "bg-accent-bg text-ink [&>span:first-child]:text-accent-text",
  idle: "bg-raised text-ink-secondary [&>span:first-child]:text-ink-muted",
};

/** Month over day, like a page torn off a desk calendar. */
export function DateTile({ date, over, tone = "idle", className }: { date: Date | null; /** The event has happened, so a missing date is not "to be decided". */ over?: boolean; tone?: keyof typeof tones; className?: string }) {
  return (
    <div className={cn("flex w-12 shrink-0 flex-col items-center rounded-2xl pb-1.5 pt-2", tones[tone], className)}>
      <span className="text-[11.5px] font-semibold leading-none">{date ? formatDate(date, "MMM") : over ? "Past" : "TBD"}</span>
      <span className="mt-1 text-[1.3rem] font-semibold leading-none tabular-nums">{date ? formatDate(date, "d") : "–"}</span>
    </div>
  );
}
