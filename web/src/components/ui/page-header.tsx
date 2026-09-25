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
    <div className={cn("mb-3 flex flex-wrap items-end justify-between gap-2.5 animate-fade-up", className)}>
      <div className="min-w-0">
        {eyebrow ? <div className="mb-1 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-primary-text">{eyebrow}</div> : null}
        <h1 className="line-clamp-2 break-words text-[1.35rem] sm:text-[1.5rem]">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-[13px] text-ink-secondary">{description}</p> : null}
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
    <div className={cn("flex flex-col items-center justify-center px-5 py-8 text-center", className)}>
      {icon ? <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-primary-bg text-primary-text [&_svg]:size-5">{icon}</div> : null}
      <h3 className="text-[14px] font-semibold">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-[12.5px] text-ink-secondary">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

const statTones = {
  default: "bg-hover text-ink-secondary",
  primary: "bg-primary-bg text-primary-text",
  success: "bg-success-bg text-success-dark",
  warning: "bg-warning-bg text-warning-dark",
  danger: "bg-danger-bg text-danger-dark",
  accent: "bg-accent-bg text-accent-text",
  cyan: "bg-chip-cyan-bg text-chip-cyan-text",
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
        <div className="text-[12px] font-semibold text-ink-secondary">{label}</div>
        {icon ? <div className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg [&_svg]:size-[15px]", statTones[tone])}>{icon}</div> : null}
      </div>
      <div className="mt-1.5 font-display text-[1.6rem] font-bold leading-none tracking-[-0.02em]">{value}</div>
      {hint ? <div className="mt-1.5 text-[11.5px] text-ink-muted">{hint}</div> : null}
    </>
  );
  const cls = cn("block rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3.5 shadow-[var(--shadow-card)] animate-fade-up", href && "card-hover", className);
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
          <h2 className="text-[15px]">{title}</h2>
          {description ? <p className="text-[12.5px] text-ink-secondary">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
