import * as React from "react";
import { cn } from "@/lib/utils";
import type { ChipColor } from "@/lib/constants";

const chip: Record<ChipColor, string> = {
  sky: "bg-chip-sky-bg text-chip-sky-text",
  cyan: "bg-chip-cyan-bg text-chip-cyan-text",
  orange: "bg-chip-orange-bg text-chip-orange-text",
  yellow: "bg-chip-yellow-bg text-chip-yellow-text",
  seafoam: "bg-chip-seafoam-bg text-chip-seafoam-text",
  sand: "bg-chip-sand-bg text-chip-sand-text",
  lemon: "bg-chip-lemon-bg text-chip-lemon-text",
  slate: "bg-chip-slate-bg text-chip-slate-text",
  peach: "bg-chip-peach-bg text-chip-peach-text",
  mint: "bg-chip-mint-bg text-chip-mint-text",
  aqua: "bg-chip-aqua-bg text-chip-aqua-text",
  indigo: "bg-chip-indigo-bg text-chip-indigo-text",
  magenta: "bg-chip-magenta-bg text-chip-magenta-text",
  purple: "bg-chip-purple-bg text-chip-purple-text",
  rose: "bg-chip-rose-bg text-chip-rose-text",
  lime: "bg-chip-lime-bg text-chip-lime-text",
  amber: "bg-chip-amber-bg text-chip-amber-text",
  zinc: "bg-chip-zinc-bg text-chip-zinc-text",
};

/** Solid dot colours matching each chip, for legends and column headers. */
const dot: Record<ChipColor, string> = {
  sky: "bg-brand-blue",
  cyan: "bg-brand-cyan",
  orange: "bg-brand-orange",
  yellow: "bg-brand-yellow",
  seafoam: "bg-teal-500",
  sand: "bg-amber-500",
  lemon: "bg-yellow-400",
  slate: "bg-slate-500",
  peach: "bg-orange-400",
  mint: "bg-emerald-500",
  aqua: "bg-teal-400",
  indigo: "bg-indigo-500",
  magenta: "bg-fuchsia-500",
  purple: "bg-violet-500",
  rose: "bg-rose-500",
  lime: "bg-lime-500",
  amber: "bg-amber-400",
  zinc: "bg-slate-400",
};

export const chipClass = (color: ChipColor) => chip[color] ?? chip.zinc;
export const dotClass = (color: ChipColor) => dot[color] ?? dot.zinc;

export function Badge({
  color = "zinc",
  size = "sm",
  className,
  dot: withDot,
  outline,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { color?: ChipColor; size?: "xs" | "sm" | "md"; dot?: boolean; outline?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-[var(--radius-control)] font-medium [&_svg]:size-3 [&_svg]:shrink-0",
        size === "xs" ? "h-[18px] px-1.5 text-[10.5px]" : size === "sm" ? "h-[22px] px-2 text-[11.5px]" : "h-7 px-3 text-[12.5px]",
        outline ? "border border-line-strong bg-transparent text-ink-secondary" : chipClass(color),
        className,
      )}
      {...props}
    >
      {withDot ? <span className={cn("size-1.5 shrink-0 rounded-full", dotClass(color))} /> : null}
      <span className="min-w-0 truncate">{props.children}</span>
    </span>
  );
}
