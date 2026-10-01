import * as React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck, Check } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";
import { LogoMarquee } from "./logo-marquee";
import { Loops } from "./loops";
import { RouteStrip } from "./route-strip";
import { SiteHeader } from "./site-header";
import { StructureDiagram } from "./structure-diagram";

export type LandingStats = { members: number; paid: number; chapters: number; upcoming: number; accounts: number };

const ROLES = [
  { tag: "Everyone", name: "Volunteer", who: "Anyone who signs up", items: ["Home: my week", "Events and proposals", "My tasks", "Teams", "People"] },
  { tag: "Per event", name: "Event committee", who: "Chair, Vice Chair, team leads", items: ["Everything a volunteer sees", "Run the event and its report", "Teams, leads and members", "The event board"] },
  { tag: "Per chapter", name: "Chapter ExCom", who: "Chapter chair, secretary…", items: ["Everything above, for the chapter", "Approve chapter events", "Chapter committee and teams"] },
  { tag: "Whole branch", name: "SB ExCom", who: "Student Branch officers", items: ["Everything above", "Roster, paid and unpaid", "Chapters and their ExCom", "Branch settings"] },
];

const BADGES = [
  { state: "plain", title: "Signed up", text: "Anyone from SLIIT can join as a volunteer, even before their IEEE membership is processed." },
  { state: "verified", title: "Verified member", text: "Email matches the IEEE roster. The blue check appears on the profile and everywhere the name shows." },
  { state: "paid", title: "Paid member", text: "Membership is active for the year. The photo gets the Pilott ring, the same way pro accounts do elsewhere." },
] as const;

export function Landing({ stats }: { stats: LandingStats }) {
  const paidPct = stats.members ? Math.round((stats.paid / stats.members) * 100) : 0;
  return (
    <div className="bg-canvas text-ink">
      <SiteHeader />

      {/* Hero */}
      <Sheet id="hero" hatch className="pt-16">
        <div className="grid items-end gap-12 pb-14 pt-14 sm:pt-20 lg:grid-cols-[1.25fr_0.75fr] lg:gap-12 lg:pb-20 lg:pt-24">
          <div>
            <span aria-hidden className="block size-2 bg-primary animate-fade-in" />
            <h1 className="mt-10 font-display text-[3.1rem] font-normal leading-[0.98] tracking-[-0.03em] sm:mt-14 sm:text-[4.4rem] xl:text-[5rem] animate-fade-up">
              Your student branch,
              <br />
              <em className="brand-text pr-[0.12em] italic">on autopilot.</em>
            </h1>
            <p className="mt-7 max-w-xl text-[16px] leading-relaxed text-ink-secondary sm:text-[18px] animate-fade-up stagger-2">
              Members verified against the IEEE roster, chapters and teams in one place, and events with a board that stays simple.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3 animate-fade-up stagger-3">
              <ButtonLink href="/signup" variant="gradient" size="xl">
                Create your account <ArrowRight />
              </ButtonLink>
              <ButtonLink href="/login" variant="outline" size="xl">
                Sign in
              </ButtonLink>
            </div>
          </div>

          {/* Live numbers, framed like a reading on a panel */}
          <div className="hatch border border-line p-5 sm:p-7 animate-fade-up stagger-4">
            <div className="ticks border border-primary/70 bg-canvas">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <span className="eyebrow">Branch status</span>
                <span className="label-mono inline-flex items-center gap-2 text-[9.5px] text-success">
                  <span className="relative flex size-1.5">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
                    <span className="relative inline-flex size-1.5 rounded-full bg-success" />
                  </span>
                  Live
                </span>
              </div>
              <dl className="grid grid-cols-2">
                <Reading value={stats.members} label="IEEE members on the roster" className="border-b border-r border-line" />
                <Reading value={paidPct} suffix="%" label="Memberships paid" className="border-b border-line" />
                <Reading value={stats.chapters} label="Chapters and affinity groups" className="border-r border-line" />
                <Reading value={stats.upcoming} label="Events coming up" />
              </dl>
              <div className="label-mono border-t border-line px-4 py-2.5 text-[9.5px] text-ink-muted">IEEE Student Branch of SLIIT · Malabe</div>
            </div>
          </div>
        </div>

        <div className="border-t border-line pb-8 pt-7">
          <RouteStrip />
        </div>
      </Sheet>

      {/* Logos */}
      <Sheet>
        <div className="grid items-center gap-6 py-9 md:grid-cols-[auto_1fr] md:gap-12">
          <span className="eyebrow">The branch and its chapters</span>
          <LogoMarquee />
        </div>
      </Sheet>

      {/* How it works */}
      <Sheet id="how" hatch>
        <div className="py-20 md:py-28">
          <SectionHeading eyebrow="How it works" title="Three loops keep the branch flying." description="Each one runs on its own rhythm. Pilott keeps them turning so nobody has to chase a spreadsheet." />
          <Loops />
        </div>
      </Sheet>

      {/* Structure */}
      <Sheet id="structure">
        <div className="py-20 md:py-28">
          <SectionHeading eyebrow="Structure" title="Everything hangs off the branch." description="Student Branch, then the ExCom, then chapters with their own ExCom, then events with a committee and teams. Nothing gets lost between levels." />
          <StructureDiagram />
        </div>
      </Sheet>

      {/* Roles */}
      <Sheet id="roles" hatch>
        <div className="py-20 md:py-28">
          <SectionHeading eyebrow="Simple by design" title="Everyone sees just what they need." description="A volunteer never has to look at admin screens. Each committee gets the extra tools only for its own level, the moment they are appointed." />
          <div className="grid border-l border-t border-line sm:grid-cols-2 xl:grid-cols-4">
            {ROLES.map((r, i) => (
              <div key={r.name} className="group flex flex-col border-b border-r border-line p-6 transition-colors duration-300 hover:bg-surface">
                <div className="flex items-center justify-between">
                  <span className="bg-primary px-2 py-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-white">{r.tag}</span>
                  {/* Access level: one more bar lit at each step up. */}
                  <span className="flex gap-1" aria-hidden>
                    {ROLES.map((_, j) => (
                      <span key={j} className={cn("h-3 w-1 transition-colors duration-300", j <= i ? "bg-primary-text" : "bg-line-strong")} />
                    ))}
                  </span>
                </div>
                <h3 className="mt-6 font-display text-[1.7rem] font-normal leading-tight tracking-[-0.01em]">{r.name}</h3>
                <p className="mt-1 text-[13px] text-ink-muted">{r.who}</p>
                <ul className="mt-5 space-y-2.5 border-t border-line pt-5">
                  {r.items.map((it) => (
                    <li key={it} className="flex items-start gap-2.5 text-[13.5px] text-ink-secondary">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-primary-text" /> {it}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </Sheet>

      {/* Profiles */}
      <Sheet id="profiles">
        <div className="grid items-center gap-12 py-20 md:py-28 lg:grid-cols-[0.85fr_1.15fr]">
          <SectionHeading className="mb-0" eyebrow="Profiles" title="A profile that shows who is really a member." description="Verification is automatic. Paid members get the Pilott ring; everyone gets a clean public profile with their roles." />
          <div className="hatch border border-line p-5 sm:p-8">
            <div className="ticks divide-y divide-line border border-primary/70 bg-canvas">
              {BADGES.map((b) => (
                <div key={b.state} className="flex items-center gap-5 p-5 transition-colors duration-300 hover:bg-surface">
                  <Face state={b.state} />
                  <div className="min-w-0">
                    <div className="font-display text-[1.35rem] leading-tight">{b.title}</div>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-ink-secondary">{b.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Sheet>

      {/* CTA */}
      <Sheet hatch>
        <div className="py-20 md:py-28">
          <div className="eyebrow">Ready in 30 seconds</div>
          <h2 className="mt-6 font-display text-[3rem] font-normal leading-none tracking-[-0.03em] sm:text-[4.5rem]">
            Ready to <em className="brand-text pr-[0.08em] italic">fly?</em>
            <span aria-hidden className="ml-1 inline-block h-[0.8em] w-[3px] translate-y-[0.08em] bg-primary-text animate-blink" />
          </h2>
          <p className="mt-6 max-w-lg text-[16px] leading-relaxed text-ink-secondary">Sign up with the email on your IEEE account and you are verified before you finish reading this.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href="/signup" variant="gradient" size="xl">
              Create your account <ArrowRight />
            </ButtonLink>
            <ButtonLink href="/login" variant="outline" size="xl">
              Sign in
            </ButtonLink>
          </div>
        </div>
      </Sheet>

      <footer className="px-3 sm:px-6">
        <div className="guides mx-auto max-w-[86rem] px-4 sm:px-10">
          <div className="grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <Logo height={28} />
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-secondary">The calm way to run an IEEE student branch. Built for the IEEE Student Branch of SLIIT, Malabe.</p>
            </div>
            <FooterCol
              title="Product"
              links={[
                ["#how", "How it works"],
                ["#structure", "Structure"],
                ["#roles", "Roles"],
                ["#profiles", "Profiles"],
              ]}
            />
            <FooterCol
              title="Account"
              links={[
                ["/login", "Sign in"],
                ["/signup", "Create account"],
              ]}
            />
          </div>
          <div className="label-mono flex flex-col gap-2 border-t border-line py-6 text-[9.5px] text-ink-muted md:flex-row md:items-center md:justify-between">
            <span>© 2026 Pilott</span>
            <span>Independent of IEEE · IEEE is a trademark of the Institute of Electrical and Electronics Engineers</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

/**
 * One band of the page. The content column has dashed guides down both edges; with `hatch` the
 * gutters outside it are hatched, so the column reads as a sheet laid on a drawing board.
 */
function Sheet({ id, hatch, className, children }: { id?: string; hatch?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={cn("scroll-mt-16 border-b border-line px-3 sm:px-6", hatch && "hatch-soft", className)}>
      <div className="guides mx-auto max-w-[86rem] bg-canvas px-4 sm:px-10">{children}</div>
    </section>
  );
}

function SectionHeading({ eyebrow, title, description, className }: { eyebrow: string; title: string; description?: string; className?: string }) {
  return (
    <div className={cn("mb-12 max-w-2xl md:mb-14", className)}>
      <div className="eyebrow">{eyebrow}</div>
      <h2 className="mt-5 font-display text-[2.3rem] font-normal leading-[1.06] tracking-[-0.02em] text-ink md:text-[3.1rem]">{title}</h2>
      {description ? <p className="mt-5 text-[15px] leading-relaxed text-ink-secondary md:text-[16px]">{description}</p> : null}
    </div>
  );
}

/** A number that counts up once on load. Screen readers get the final value straight away. */
function Reading({ value, suffix, label, className }: { value: number; suffix?: string; label: string; className?: string }) {
  return (
    <div className={cn("px-4 py-5 sm:px-5 sm:py-6", className)}>
      <dd className="font-display text-[2.9rem] font-normal leading-none tracking-[-0.02em] sm:text-[3.5rem]">
        <span className="sr-only">
          {value}
          {suffix}
        </span>
        <span aria-hidden className="count-up tabular-nums" style={{ "--to": value } as React.CSSProperties} />
        {suffix ? <span aria-hidden>{suffix}</span> : null}
      </dd>
      <dt className="label-mono mt-3 text-[9.5px] leading-relaxed text-ink-muted">{label}</dt>
    </div>
  );
}

function Face({ state }: { state: "plain" | "verified" | "paid" }) {
  const face = <span className="flex size-full items-center justify-center rounded-full bg-chip-sky-bg font-mono text-[15px] font-medium text-chip-sky-text">SJ</span>;
  return (
    <span className="relative inline-flex size-16 shrink-0">
      {state === "paid" ? (
        <span className="ring-pro inline-flex size-full rounded-full p-[3px]">
          <span className="inline-flex size-full rounded-full bg-canvas p-[3px]">{face}</span>
        </span>
      ) : (
        <span className="inline-flex size-full rounded-full border border-line-strong p-[5px]">{face}</span>
      )}
      {state !== "plain" ? (
        <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-canvas p-0.5">
          <BadgeCheck className="size-5 fill-brand-blue text-white" />
        </span>
      ) : null}
    </span>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <div className="label-mono text-ink-muted">{title}</div>
      <ul className="mt-4 space-y-2.5">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="group inline-flex items-center gap-1 text-sm font-medium text-ink-secondary transition-colors hover:text-ink">
              {label}
              <ArrowUpRight className="size-3.5 -translate-x-1 opacity-0 transition-[opacity,transform] duration-300 ease-[var(--ease-glide)] group-hover:translate-x-0 group-hover:opacity-100" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
