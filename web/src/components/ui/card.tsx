import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, hover, ...props }: React.HTMLAttributes<HTMLDivElement> & { hover?: boolean }) {
  return <div className={cn("card bg-surface", hover && "card-hover", className)} {...props} />;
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
    // From sm up the action stays beside the title and a long description wraps under it instead.
    <div className={cn("flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-5 pt-4 pb-3 sm:flex-nowrap", className)} {...props}>
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        {icon ? <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-raised text-ink-secondary [&_svg]:size-4">{icon}</span> : null}
        <div className="min-w-0">
          <h3 className="text-[15.5px] leading-tight">{title}</h3>
          {description ? <p className="mt-1 text-[13px] text-ink-secondary">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
    </div>
  );
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 py-3", className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex items-center justify-end gap-2 px-5 pb-4 pt-2", className)} {...props} />;
}
