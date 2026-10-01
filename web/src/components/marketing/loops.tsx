"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { PlaneShape } from "./plane";

const LOOPS = [
  {
    id: "membership",
    tag: "Membership loop",
    steps: ["Import", "Match", "Badge"],
    words: "roster · check · ring",
    lead: "Where members stay verified",
    text: "Upload the weekly SAMIEEE export, Excel or CSV. Sign-ups are matched by email, members get the blue check and paid members get the ring.",
    rhythm: "Every week",
  },
  {
    id: "branch",
    tag: "Branch loop",
    steps: ["Pick", "Appoint", "Team up"],
    words: "chapters · excom · teams",
    lead: "Where the year takes shape",
    text: "The branch picks its chapters from the IEEE catalog, appoints each ExCom and sets up standing teams. Officers only see their own corner.",
    rhythm: "Once a year",
  },
  {
    id: "event",
    tag: "Event loop",
    steps: ["Propose", "Plan", "Report"],
    words: "committee · board · report",
    lead: "Where events actually happen",
    text: "Anyone can propose. Officers approve, the committee plans on a three-column board, and the report goes to the Section.",
    rhythm: "Every event",
  },
] as const;

const R = 160;
const CY = 205;
const CX = [225, 540, 855];
const rad = (deg: number) => (deg * Math.PI) / 180;
// Rounded so the server and the browser print the same attribute strings.
const at = (cx: number, deg: number, r = R) => [Math.round((cx + r * Math.cos(rad(deg))) * 10) / 10, Math.round((CY + r * Math.sin(rad(deg))) * 10) / 10] as const;

/** Three connected loops (membership, branch, event). One is in focus at a time; the rest dim. */
export function Loops() {
  const [active, setActive] = React.useState(0);
  const [hold, setHold] = React.useState(false);
  const picked = React.useRef(false);

  React.useEffect(() => {
    if (hold || picked.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setActive((a) => (a + 1) % LOOPS.length), 5500);
    return () => window.clearInterval(t);
  }, [hold]);

  const pick = (i: number) => {
    picked.current = true;
    setActive(i);
  };

  return (
    <div onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      <div className="dot-grid rounded-[32px] bg-surface px-2 py-4 sm:px-6 sm:py-8">
        {/* Wide screens: all three side by side. */}
        <svg viewBox="0 0 1080 410" className="hidden h-auto w-full md:block" role="img" aria-label="Three loops: membership, branch and event">
          {LOOPS.map((l, i) => (
            <Loop key={l.id} loop={l} cx={CX[i]} active={active === i} onPick={() => pick(i)} />
          ))}
        </svg>
        {/* Phones: only the loop in focus. */}
        <svg viewBox={`${CX[active] - 200} 5 400 400`} className="mx-auto h-auto w-full max-w-[24rem] md:hidden" role="img" aria-label={LOOPS[active].tag}>
          <Loop loop={LOOPS[active]} cx={CX[active]} active onPick={() => {}} />
        </svg>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {LOOPS.map((l, i) => {
          const on = active === i;
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => pick(i)}
              onFocus={() => pick(i)}
              aria-pressed={on}
              className={cn("group flex flex-col rounded-[28px] p-5 text-left transition-[background-color,box-shadow] duration-300 sm:p-6", on ? "bg-raised ring-1 ring-primary/50" : "bg-surface hover:bg-raised/70")}
            >
              <span className="flex items-center gap-3">
                <span className={cn("flex size-4 items-center justify-center rounded-full border-2 transition-colors duration-300", on ? "border-primary" : "border-line-strong")}>
                  <span className={cn("size-1.5 rounded-full transition-[background-color,scale] duration-300", on ? "scale-100 bg-primary" : "scale-0 bg-primary")} />
                </span>
                <span className="text-[15px] font-semibold text-ink">{l.tag}</span>
                <span className="caption ml-auto rounded-full bg-canvas/40 px-2.5 py-0.5 text-ink-muted">{l.rhythm}</span>
              </span>
              <span className="mt-3 pl-7 text-[1.3rem] font-semibold leading-[1.2] tracking-[-0.02em] text-ink">{l.lead}</span>
              <span className="mt-2 pl-7 text-[14px] leading-relaxed text-ink-secondary">{l.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Loop({ loop, cx, active, onPick }: { loop: (typeof LOOPS)[number]; cx: number; active: boolean; onPick: () => void }) {
  const [topX, topY] = at(cx, -90);
  const [rightX, rightY] = at(cx, 30);
  const [leftX, leftY] = at(cx, 150);
  const orbit = `M ${cx} ${CY - R} A ${R} ${R} 0 1 1 ${cx - 0.01} ${CY - R}`;
  const stroke = active ? "var(--color-primary-text)" : "var(--color-line-strong)";
  const label = active ? "var(--color-ink)" : "var(--color-ink-muted)";

  return (
    <g className="cursor-pointer" onClick={onPick}>
      <circle cx={cx} cy={CY} r={R + 24} fill="none" stroke="var(--color-primary)" strokeWidth="1" className="transition-opacity duration-500" opacity={active ? 0.3 : 0} />
      <circle cx={cx} cy={CY} r={R} fill="transparent" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeDasharray="1 7" className={cn("transition-[stroke] duration-500", active && "animate-dash")} />

      {/* Direction of travel */}
      {[-30, 90, 210].map((deg) => {
        const [x, y] = at(cx, deg);
        return <path key={deg} d="M -6 -5.5 L 0 0 L -6 5.5" transform={`translate(${x} ${y}) rotate(${deg + 90})`} fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="transition-[stroke] duration-500" />;
      })}

      {active ? (
        <g className="motion-reduce:hidden">
          <animateMotion dur="11s" repeatCount="indefinite" rotate="auto" path={orbit} />
          <PlaneShape />
        </g>
      ) : null}

      {/* Steps */}
      {(
        [
          [topX, topY],
          [rightX, rightY],
          [leftX, leftY],
        ] as const
      ).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="7.5" fill="var(--color-surface)" stroke={stroke} strokeWidth="1.8" className="transition-[stroke] duration-500" />
      ))}
      <g fontFamily="var(--font-sans)" fontWeight="500" fontSize="15" fill={label} className="transition-[fill] duration-500">
        <text x={topX} y={topY + 38} textAnchor="middle">
          {loop.steps[0]}
        </text>
        <text x={rightX - 18} y={rightY + 5} textAnchor="end">
          {loop.steps[1]}
        </text>
        <text x={leftX + 18} y={leftY + 5} textAnchor="start">
          {loop.steps[2]}
        </text>
      </g>

      {/* Name plate */}
      <rect x={cx - 104} y={CY - 38} width="208" height="36" rx="18" fill={active ? "var(--color-primary)" : "var(--color-raised)"} stroke="none" className="transition-[fill,stroke] duration-500" />
      <text x={cx} y={CY - 14.5} textAnchor="middle" fontFamily="var(--font-sans)" fontWeight="600" fontSize="15" fill={active ? "#fff" : "var(--color-ink-secondary)"} className="transition-[fill] duration-500">
        {loop.tag}
      </text>
      <text x={cx} y={CY + 24} textAnchor="middle" fontFamily="var(--font-sans)" fontSize="13" fill={active ? "var(--color-ink-secondary)" : "var(--color-ink-muted)"} className="transition-[fill] duration-500">
        {loop.words}
      </text>
    </g>
  );
}
