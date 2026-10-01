import * as React from "react";
import Link from "next/link";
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
    <div className={cn("mb-4 flex flex-wrap items-end justify-between gap-x-2.5 gap-y-3 border-b border-line pb-3.5 animate-fade-up", className)}>
      <div className="min-w-0">
        {eyebrow ? <div className="eyebrow mb-2">{eyebrow}</div> : null}
        <h1 className="line-clamp-2 break-words text-[1.6rem] sm:text-[1.9rem]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-[13px] text-ink-secondary">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("hatch-soft flex flex-col items-center justify-center px-5 py-9 text-center", className)}>
      {icon ? <div className="mb-3 flex size-10 items-center justify-center rounded-[var(--radius-control)] border border-primary-ring/70 bg-surface text-primary-text [&_svg]:size-[18px]">{icon}</div> : null}
      <h3 className="text-[16px]">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-[12.5px] text-ink-secondary">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

const statTones = {
  default: "text-ink-muted",
  primary: "text-primary-text",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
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
        <div className="label-mono text-ink-muted">{label}</div>
        {icon ? <div className={cn("flex shrink-0 items-center justify-center [&_svg]:size-4", statTones[tone])}>{icon}</div> : null}
      </div>
      <div className="mt-3 font-display text-[2.35rem] font-normal leading-none tracking-[-0.02em] tabular-nums">{value}</div>
      {hint ? <div className="mt-2 text-[11.5px] text-ink-secondary">{hint}</div> : null}
    </>
  );
  const cls = cn("block rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3.5 animate-fade-up", href && "card-hover", className);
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
    <section className={cn("animate-fade-up", className)}>
      <div className="mb-2.5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[1.3rem]">{title}</h2>
          {description ? <p className="mt-0.5 text-[12.5px] text-ink-secondary">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
