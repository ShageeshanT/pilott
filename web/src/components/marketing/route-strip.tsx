import { cn } from "@/lib/utils";
import { PlaneGlyph } from "./plane";

const STOPS = [
  { label: "Roster in", at: 0 },
  { label: "Members verified", at: 0.25 },
  { label: "Teams set", at: 0.5 },
  { label: "Event flown", at: 0.75 },
  { label: "Report filed", at: 1 },
];

/**
 * A year in the branch as a flight route: five waypoints on a dashed line, a plane that crosses
 * it, and the mark's gradient drawn in behind the plane. CSS only. `compact` names every other
 * stop, for narrow boxes.
 */
export function RouteStrip({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("relative h-9 [container-type:inline-size]", className)} aria-hidden>
      <div className="absolute inset-x-0 top-[5px] border-t border-dashed border-line-strong" />
      <div className="route-trail brand-line absolute inset-x-0 top-[5px] h-px" />
      {STOPS.map((s, i) => {
        const first = i === 0;
        const last = i === STOPS.length - 1;
        return (
          <div
            key={s.label}
            className={cn("absolute top-0 flex flex-col gap-3", first ? "items-start" : last ? "items-end" : "-translate-x-1/2 items-center", i % 2 === 1 && (compact ? "[&>span:last-child]:hidden" : "max-sm:[&>span:last-child]:hidden"))}
            style={last ? { right: 0 } : { left: `${s.at * 100}%` }}
          >
            <span className="route-stop size-[11px] rounded-full border border-primary-text bg-canvas" style={{ "--at": s.at } as React.CSSProperties} />
            <span className="label-mono whitespace-nowrap text-[9.5px] text-ink-muted">{s.label}</span>
          </div>
        );
      })}
      <div className="route-plane absolute -left-3 top-[5.5px] -translate-y-1/2">
        <PlaneGlyph size={24} />
      </div>
    </div>
  );
}
