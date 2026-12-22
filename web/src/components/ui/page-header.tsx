import * as React from "react";
import Link from "next/link";
import { Art, type ArtName } from "./art";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-6 flex flex-wrap items-end justify-between gap-x-3 gap-y-3", className)}>
      <div className="min-w-0">
        {eyebrow ? <div className="eyebrow mb-1">{eyebrow}</div> : null}
        <h1 className="line-clamp-2 break-words text-[1.55rem] sm:text-[1.8rem]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-pretty text-[14px] text-ink-secondary">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 print:hidden">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  art,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  /** A picture in place of the icon, for a page that is empty as a whole. */
  art?: ArtName;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-5 py-10 text-center", className)}>
      {art ? <Art name={art} sizes="112px" className="mb-3 size-28" /> : null}
      {icon && !art ? <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-raised text-ink-secondary [&_svg]:size-5">{icon}</div> : null}
      <h3 className="text-[15.5px]">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-[13px] text-ink-secondary">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

const statTones = {
  default: "text-ink-muted",
  primary: "text-primary-text",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger-dark",
  accent: "text-accent",
  cyan: "text-brand-cyan",
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
  className,
  href,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: keyof typeof statTones;
  className?: string;
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="text-[13px] font-medium text-ink-secondary">{label}</div>
        {icon ? <div className={cn("flex shrink-0 items-center justify-center [&_svg]:size-4", statTones[tone])}>{icon}</div> : null}
      </div>
      <div className="mt-3 text-[1.9rem] font-medium leading-none tracking-[-0.02em] tabular-nums">{value}</div>
      {hint ? <div className="mt-2 text-[12.5px] text-ink-muted">{hint}</div> : null}
    </>
  );
  const cls = cn("block card bg-surface px-5 py-4", href && "card-hover", className);
  if (href) {
    return (
      <Link href={href} className={cls}>
        {body}
      </Link>
    );
  }
  return <div className={cls}>{body}</div>;
}

export function Section({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2 touch:min-h-10">
        <div>
          <h2 className="text-[1.15rem]">{title}</h2>
          {description ? <p className="mt-0.5 text-[13px] text-ink-secondary">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
