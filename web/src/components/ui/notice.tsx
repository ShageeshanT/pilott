import * as React from "react";
import { cn } from "@/lib/utils";

const tones = {
  info: "bg-primary-soft text-primary-text",
  success: "bg-success-soft text-success-dark",
  warning: "bg-warning-soft text-warning-dark",
  danger: "bg-danger-soft text-danger-dark",
};

/** A tinted banner inside a page or card: a rule to know, a thing waiting, a result. */
export function Notice({
  tone = "info",
  icon,
  title,
  children,
  action,
  className,
}: {
  tone?: keyof typeof tones;
  icon?: React.ReactNode;
  title?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start gap-x-3 gap-y-2 rounded-2xl px-4 py-3 text-[13px] animate-fade-in", tones[tone], className)}>
      {icon ? <span className="mt-0.5 shrink-0 [&_svg]:size-4">{icon}</span> : null}
      <div className="min-w-0 flex-1 basis-48">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn("text-ink-secondary", title && "mt-0.5")}>{children}</div> : null}
      </div>
      {action ? <div className="shrink-0 self-center">{action}</div> : null}
    </div>
  );
}
