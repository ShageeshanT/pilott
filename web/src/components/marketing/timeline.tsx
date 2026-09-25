import { cn } from "@/lib/utils";

const STEPS = [
  { n: "01", title: "Roster in", text: "The admin uploads the weekly SAMIEEE export, Excel or CSV. Pilott matches every row by member number.", tag: "Weekly" },
  { n: "02", title: "Sign up, get verified", text: "Students sign up with the email on their IEEE account. Members get the check; paid members get the ring.", tag: "Instant" },
  { n: "03", title: "Chapters and teams", text: "The ExCom picks the branch's chapters. Standing teams run the year; every event gets its own OC.", tag: "Once a year" },
  { n: "04", title: "Plan, do, report", text: "Propose, approve, plan on the board, then send the post-event report to the Section.", tag: "Every event" },
];

/** Horizontal four-step process on desktop, vertical on phones. */
export function Timeline({ className }: { className?: string }) {
  return (
    <ol className={cn("relative grid gap-10 md:grid-cols-4 md:gap-6", className)}>
      <span aria-hidden className="absolute left-5 top-2 h-[calc(100%-1rem)] w-px bg-line-strong md:left-[12.5%] md:right-[12.5%] md:top-5 md:h-px md:w-auto" />
      {STEPS.map((s) => (
        <li key={s.n} className="group relative flex gap-5 md:flex-col md:items-center md:text-center">
          <span className="relative z-[1] flex size-10 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface font-mono text-xs font-semibold text-ink-secondary transition-all duration-300 group-hover:border-primary group-hover:bg-primary group-hover:text-white group-hover:shadow-[var(--shadow-glow)]">
            {s.n}
          </span>
          <div className="md:mt-5 md:max-w-[15rem]">
            <h3 className="font-display text-lg font-semibold tracking-tight">{s.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{s.text}</p>
            <span className="mt-3 inline-flex rounded-full border border-line bg-canvas px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">{s.tag}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
