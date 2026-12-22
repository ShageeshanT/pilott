"use client";

import * as React from "react";
import { cn, pluralize } from "@/lib/utils";

export type MonthPoint = { label: string; long: string; value: number };

/** The scale's marks: zero, a round number at or above the highest column, and what fits between. */
function ticksFor(max: number) {
  const size = 10 ** Math.floor(Math.log10(Math.max(1, max / 4)));
  const step = [1, 2, 5, 10].map((n) => n * size).find((s) => max / s <= 4) ?? max;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/**
 * One column per month. Point at a month, tap it, or focus the chart and use the arrow keys to read
 * its exact number. The page also lists the same numbers in a table.
 */
export function MonthChart({ name, unit, points }: { name: string; unit: string; points: MonthPoint[] }) {
  const [active, setActive] = React.useState<number | null>(null);
  const plot = React.useRef<HTMLDivElement>(null);
  const max = Math.max(0, ...points.map((p) => p.value));
  const ticks = ticksFor(max);
  const top = ticks[ticks.length - 1] || 1;
  const height = (v: number) => `${(v / top) * 100}%`;
  const peak = points.findIndex((p) => p.value === max);
  const last = points.length - 1;
  const shown = active === null ? null : points[active];

  const pointAt = (e: React.PointerEvent) => {
    const box = plot.current?.getBoundingClientRect();
    if (box?.width) setActive(Math.min(last, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * points.length))));
  };
  const onKey = (e: React.KeyboardEvent) => {
    const from = active ?? -1;
    const to = { ArrowRight: Math.min(last, from + 1), ArrowLeft: active === null ? last : Math.max(0, from - 1), Home: 0, End: last }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      setActive(to);
    } else if (e.key === "Escape") setActive(null);
  };

  return (
    <div
      role="group"
      aria-roledescription="chart"
      aria-label={`${name}. Use the left and right arrow keys to read each month.`}
      tabIndex={0}
      onKeyDown={onKey}
      onBlur={() => setActive(null)}
      className="@container flex touch-pan-y select-none gap-2 rounded-[var(--radius-control)] pt-5"
    >
      <div aria-hidden className="relative h-40 w-7 shrink-0">
        {ticks.map((t) => (
          <span key={t} className="absolute right-0 translate-y-1/2 text-[11px] leading-none tabular-nums text-ink-muted" style={{ bottom: height(t) }}>
            {t.toLocaleString("en")}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1" onPointerMove={pointAt} onPointerDown={pointAt} onPointerLeave={(e) => (e.pointerType === "mouse" ? setActive(null) : undefined)}>
        <div ref={plot} aria-hidden className="relative h-40">
          {ticks.map((t) => (
            <span key={t} className={cn("absolute inset-x-0 border-t", t === 0 ? "border-line-strong" : "border-line")} style={{ bottom: height(t) }} />
          ))}
          <div className="absolute inset-0 flex items-end">
            {points.map((p, i) => (
              <span key={p.long} className="relative flex h-full flex-1 items-end justify-center">
                <span
                  data-column={p.value}
                  className={cn("w-3/5 max-w-6 rounded-t-[4px] bg-primary transition-opacity duration-150", active !== null && active !== i && "opacity-45")}
                  style={{ height: height(p.value) }}
                />
                {i === peak && active === null ? (
                  <span className="absolute left-1/2 -translate-x-1/2 pb-1 text-[11.5px] font-semibold leading-none tabular-nums text-ink" style={{ bottom: height(p.value) }}>
                    {p.value.toLocaleString("en")}
                  </span>
                ) : null}
              </span>
            ))}
          </div>
          {shown && active !== null ? (
            <Readout at={(active + 0.5) / points.length} bottom={height(shown.value)}>
              <span className="block text-[13px] font-semibold text-ink">{pluralize(shown.value, unit)}</span>
              <span className="block text-[11.5px] text-ink-secondary">{shown.long}</span>
            </Readout>
          ) : null}
        </div>
        <div aria-hidden className="mt-2 flex">
          {points.map((p, i) => (
            <span key={p.long} className={cn("flex-1 text-center text-[11px] leading-none", active === i ? "font-semibold text-ink" : "text-ink-muted")}>
              <span className="@md:hidden">{p.label[0]}</span>
              <span className="hidden @md:inline">{p.label}</span>
            </span>
          ))}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {shown ? `${shown.long}: ${pluralize(shown.value, unit)}` : ""}
      </p>
    </div>
  );
}

/** The little label over a column. Shifting it by its own position keeps it inside the chart at both ends. */
function Readout({ at, bottom, children }: { at: number; bottom: string; children: React.ReactNode }) {
  return (
    <span
      className="pointer-events-none absolute z-10 mb-1.5 whitespace-nowrap rounded-xl bg-raised px-2.5 py-1.5 shadow-[var(--shadow-pop)]"
      style={{ left: `${at * 100}%`, bottom, transform: `translateX(-${at * 100}%)` }}
    >
      {children}
    </span>
  );
}
