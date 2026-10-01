import { cn, formatDate } from "@/lib/utils";

const tones = {
  // Happening: the event is being planned or is on the calendar.
  hot: "border-primary-text/50 bg-primary-soft text-ink [&>span:first-child]:text-primary-text",
  // Waiting on a decision.
  warm: "border-accent/45 bg-accent-soft text-ink [&>span:first-child]:text-accent-text",
  idle: "border-line-strong text-ink-secondary [&>span:first-child]:text-ink-muted",
};

/** Month over day, like a page torn off a desk calendar. */
export function DateTile({ date, tone = "idle", className }: { date: Date | null; tone?: keyof typeof tones; className?: string }) {
  return (
    <div className={cn("flex w-11 shrink-0 flex-col items-center rounded-[var(--radius-control)] border pb-1 pt-1.5", tones[tone], className)}>
      <span className="font-mono text-[9.5px] font-medium uppercase leading-none tracking-[0.1em]">{date ? formatDate(date, "MMM") : "TBD"}</span>
      <span className="mt-0.5 font-display text-[1.45rem] font-normal leading-none tabular-nums">{date ? formatDate(date, "d") : "–"}</span>
    </div>
  );
}
