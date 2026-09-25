import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, hover, ...props }: React.HTMLAttributes<HTMLDivElement> & { hover?: boolean }) {
  return <div className={cn("rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]", hover && "card-hover", className)} {...props} />;
}

export function CardHeader({
  className,
  title,
  description,
  actions,
  icon,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-2 px-4 pt-3.5 pb-2.5", className)} {...props}>
      <div className="flex min-w-0 items-start gap-2.5">
        {icon ? <span className="mt-px flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary-bg text-primary-text [&_svg]:size-3.5">{icon}</span> : null}
        <div className="min-w-0">
          <h3 className="font-display text-[14px] font-semibold leading-tight tracking-[-0.01em]">{title}</h3>
          {description ? <p className="mt-0.5 text-[12.5px] text-ink-secondary">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
    </div>
  );
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-4 py-3", className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex items-center justify-end gap-2 border-t border-line px-4 py-2.5", className)} {...props} />;
}
