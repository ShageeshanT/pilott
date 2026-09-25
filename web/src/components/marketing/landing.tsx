import Link from "next/link";
import { ArrowRight, BadgeCheck, CalendarDays, Check, KanbanSquare, Layers, Settings, ShieldCheck, Users, UsersRound } from "lucide-react";
import { LogoLockup } from "@/components/ui/logo";
import { cn } from "@/lib/utils";
import { LogoMarquee } from "./logo-marquee";
import { Silk } from "./silk";
import { SiteHeader } from "./site-header";
import { StructureDiagram } from "./structure-diagram";
import { Timeline } from "./timeline";

export type LandingStats = { members: number; paid: number; chapters: number; upcoming: number; accounts: number };

export function Landing({ stats }: { stats: LandingStats }) {
  const paidPct = stats.members ? Math.round((stats.paid / stats.members) * 100) : 0;
  return (
    <div className="bg-surface">
      <SiteHeader />

      {/* Hero */}
      <section id="hero" className="relative isolate overflow-hidden bg-[#090c17] text-white">
        <div className="absolute inset-y-0 right-0 w-full lg:w-[72%] [mask-image:linear-gradient(90deg,transparent,black_38%)]">
          <Silk />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#090c17] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-[#090c17] via-[#090c17]/60 to-transparent" />
        <div className="pointer-events-none absolute inset-0 bg-[#090c17]/55 lg:hidden" />

        <div className="relative mx-auto flex min-h-[92vh] max-w-6xl flex-col justify-center px-5 pb-24 pt-32 sm:px-8 lg:pb-28">
          <div className="grid items-end gap-12 lg:grid-cols-[1.35fr_0.65fr]">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-white/60 animate-fade-up">
                <span className="size-1.5 rounded-full bg-brand-cyan" /> IEEE Student Branch of SLIIT
              </div>
              <h1 className="mt-6 font-display text-[3rem] font-bold leading-[1.04] tracking-[-0.03em] text-white sm:text-[4rem] lg:text-[4.3rem] animate-fade-up stagger-1">
                Your student branch, on autopilot.
              </h1>
              <p className="mt-7 max-w-lg text-lg leading-relaxed text-white/70 animate-fade-up stagger-2">
                Members verified against the IEEE roster, chapters and teams in one place, and events with a board that stays simple.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-4 animate-fade-up stagger-3">
                <Link href="/signup" className="inline-flex h-13 items-center gap-2 rounded-xl bg-primary px-7 text-base font-semibold text-white shadow-[var(--shadow-glow)] transition-all hover:bg-primary-hover hover:shadow-[0_14px_30px_-10px_rgb(26_92_245/0.6)]">
                  Create your account <ArrowRight className="size-4" />
                </Link>
                <Link href="/login" className="inline-flex h-13 items-center gap-2 rounded-xl px-4 text-base font-semibold text-white/80 transition-colors hover:text-white">
                  Sign in
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:justify-self-end animate-fade-up stagger-3">
              <HeroStat value={stats.members.toLocaleString()} unit="on the roster" label="IEEE members" />
              <HeroStat value={`${paidPct}%`} unit="this year" label="Memberships paid" light />
            </div>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-6 hidden flex-col items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-white/40 md:flex">
          Scroll
          <span className="h-8 w-px bg-gradient-to-b from-white/40 to-transparent" />
        </div>
      </section>

      {/* Intro line */}
      <section className="mx-auto max-w-4xl px-5 pt-20 text-center sm:px-8 md:pt-24">
        <p className="text-lg leading-relaxed text-ink-secondary md:text-xl">
          Pilott keeps the <strong className="font-semibold text-ink">IEEE Student Branch of SLIIT</strong> running: sign-ups matched to the roster automatically, <strong className="font-semibold text-ink">chapters, teams and committees</strong> in one place, and a board nobody needs training for.
        </p>
      </section>

      {/* Key numbers */}
      <section className="mx-auto max-w-6xl px-5 pt-16 sm:px-8 md:pt-20">
        <dl className="grid grid-cols-2 divide-line md:grid-cols-4 md:divide-x">
          <Metric value={stats.members.toLocaleString()} label="IEEE members on the roster" />
          <Metric value={`${paidPct}%`} label="Memberships paid" />
          <Metric value={String(stats.chapters)} label="Chapters & affinity groups" />
          <Metric value={String(stats.upcoming)} label="Events coming up" />
        </dl>
      </section>

      {/* Logos */}
      <section className="mx-auto max-w-6xl px-5 pt-16 sm:px-8 md:pt-20">
        <LogoMarquee />
      </section>

      {/* 01 Capabilities */}
      <section id="capabilities" className="mx-auto max-w-6xl scroll-mt-24 px-5 pt-28 sm:px-8 md:pt-36">
        <SectionHeading n="01" eyebrow="What it does" title="Three things, done properly." />
        <div className="grid gap-5 md:grid-cols-3">
          <Capability n="01" icon={<ShieldCheck />} title="Verified membership" text="Sign-ups are matched to the weekly IEEE roster, so the branch always knows who is a member and who has paid." items={["SAMIEEE export, Excel or CSV", "Blue check for members", "Ring on the photo for paid members"]} />
          <Capability n="02" icon={<Layers />} title="Chapters and teams" text="Society chapters, affinity groups, standing teams and organizing committees, with officers who only see their own corner." items={["Chapters picked from the IEEE catalog", "Standing teams for the year", "An OC created with every event"]} />
          <Capability n="03" icon={<KanbanSquare />} title="Events and tasks" text="Anyone can propose an event. Officers approve it, the OC plans it on a three-column board, and the report goes to the Section." items={["Propose, approve, plan, report", "Drag-and-drop board, no ceremony", "Post-event report built in"]} />
        </div>
      </section>

      {/* 02 Structure */}
      <section id="structure" className="mx-auto max-w-6xl scroll-mt-24 px-5 pt-28 sm:px-8 md:pt-36">
        <SectionHeading n="02" eyebrow="Structure" title="Everything hangs off the branch." description="Chapters, teams, events and tasks are connected, so nothing gets lost between committees." />
        <StructureDiagram />
      </section>

      {/* 03 How it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-5 pt-28 sm:px-8 md:pt-36">
        <SectionHeading n="03" eyebrow="How it works" title="From spreadsheet to a branch that runs itself." />
        <Timeline />
      </section>

      {/* 04 Roles */}
      <section id="roles" className="mx-auto max-w-6xl scroll-mt-24 px-5 pt-28 sm:px-8 md:pt-36">
        <SectionHeading n="04" eyebrow="Simple by design" title="Everyone sees just what they need." description="A volunteer never has to look at admin screens. Officers get the extra tools only when they are appointed." />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          <RoleCard name="Volunteer" who="Anyone who signs up" items={[["home", "Home: my week"], ["calendar", "Events & proposals"], ["board", "My tasks"], ["teams", "Teams"], ["users", "People"]]} />
          <RoleCard name="Team lead" who="Runs a team or an OC" items={[["home", "Everything a volunteer sees"], ["board", "Team board & assignments"], ["teams", "Add or remove members"]]} />
          <RoleCard name="Chapter officer" who="Chapter chair, secretary…" items={[["home", "Everything a lead sees"], ["calendar", "Approve chapter events"], ["layers", "Chapter teams & officers"]]} />
          <RoleCard name="ExCom" who="Branch officers" items={[["home", "Everything above"], ["users", "Roster, paid & unpaid"], ["layers", "Pick chapters"], ["settings", "Branch settings"]]} />
        </div>
      </section>

      {/* 05 Profiles */}
      <section id="badges" className="mx-auto max-w-6xl scroll-mt-24 px-5 pt-28 sm:px-8 md:pt-36">
        <SectionHeading n="05" eyebrow="Profiles" title="A profile that shows who is really a member." description="Verification is automatic. Paid members get the Pilott ring; everyone gets a clean public profile with their roles." />
        <div className="grid gap-5 md:grid-cols-3">
          <BadgeCard state="plain" title="Signed up" text="Anyone from SLIIT can join as a volunteer, even before their IEEE membership is processed." />
          <BadgeCard state="verified" title="Verified member" text="Email matches the IEEE roster. The blue check appears on the profile and everywhere the name shows." />
          <BadgeCard state="paid" title="Paid member" text="Membership is active for the year. The photo gets the Pilott ring, the same way pro accounts do elsewhere." />
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 pb-24 pt-28 sm:px-8 md:pt-36">
        <div className="relative overflow-hidden rounded-[2rem] bg-[#090c17] px-8 py-14 text-white md:px-16 md:py-20">
          <div className="absolute inset-y-0 right-0 w-1/2 opacity-80 [mask-image:linear-gradient(90deg,transparent,black_45%)]">
            <Silk speed={2.2} rotation={0.9} noise={0.6} />
          </div>
          <div className="relative max-w-xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/50">Ready in 30 seconds</div>
            <h2 className="mt-4 font-display text-4xl font-bold tracking-tight text-white md:text-5xl">Ready to fly?</h2>
            <p className="mt-4 text-lg text-white/70">Sign up with the email on your IEEE account and you are verified before you finish reading this.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="inline-flex h-13 items-center gap-2 rounded-xl bg-white px-7 text-base font-semibold text-ink transition-colors hover:bg-white/90">
                Create your account <ArrowRight className="size-4" />
              </Link>
              <Link href="/login" className="inline-flex h-13 items-center rounded-xl border border-white/20 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-line bg-canvas">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <LogoLockup />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-secondary">The calm way to run an IEEE student branch. Built for the IEEE Student Branch of SLIIT, Malabe.</p>
          </div>
          <FooterCol title="Product" links={[["#capabilities", "What it does"], ["#structure", "Structure"], ["#how", "How it works"], ["#roles", "Roles"]]} />
          <FooterCol title="Account" links={[["/login", "Sign in"], ["/signup", "Create account"]]} />
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted sm:px-8 md:flex-row md:items-center md:justify-between">
            <span>© 2026 Pilott</span>
            <span>Independent of IEEE · IEEE is a trademark of the Institute of Electrical and Electronics Engineers</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function HeroStat({ value, unit, label, light }: { value: string; unit: string; label: string; light?: boolean }) {
  return (
    <div className={cn("rounded-2xl p-5 backdrop-blur-md md:p-6", light ? "bg-white text-ink shadow-[var(--shadow-pop)]" : "border border-white/10 bg-[#090c17]/70 text-white")}>
      <div className="font-display text-4xl font-bold tracking-tight md:text-5xl">{value}</div>
      <div className={cn("mt-1 font-mono text-[11px] uppercase tracking-[0.16em]", light ? "text-ink-muted" : "text-white/50")}>{unit}</div>
      <div className={cn("mt-5 text-sm font-medium", light ? "text-ink-secondary" : "text-white/80")}>{label}</div>
    </div>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div className="border-l border-line px-6 py-4 first:border-l-0 md:border-l-0 md:px-8">
      <dd className="font-display text-4xl font-bold tracking-tight md:text-5xl">{value}</dd>
      <dt className="mt-2 font-mono text-[11px] uppercase tracking-[0.16em] text-ink-muted">{label}</dt>
    </div>
  );
}

function SectionHeading({ n, eyebrow, title, description }: { n: string; eyebrow: string; title: string; description?: string }) {
  return (
    <div className="mb-12 max-w-2xl md:mb-14">
      <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-primary-text">
        <span>{n}</span>
        <span className="h-px w-6 bg-primary-text/40" />
        <span>{eyebrow}</span>
      </div>
      <h2 className="mt-4 font-display text-[2.1rem] font-bold leading-[1.1] tracking-tight text-ink md:text-[2.75rem]">{title}</h2>
      {description ? <p className="mt-4 text-[15px] leading-relaxed text-ink-secondary md:text-base">{description}</p> : null}
    </div>
  );
}

function Capability({ n, icon, title, text, items }: { n: string; icon: React.ReactNode; title: string; text: string; items: string[] }) {
  return (
    <div className="card-hover flex flex-col rounded-[1.5rem] border border-line bg-surface p-7 shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs text-primary-text">{n}</span>
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary-bg text-primary-text [&_svg]:size-5">{icon}</span>
      </div>
      <h3 className="mt-8 font-display text-xl font-semibold tracking-tight">{title}</h3>
      <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{text}</p>
      <ul className="mt-6 space-y-2 border-t border-line pt-5">
        {items.map((it) => (
          <li key={it} className="flex items-start gap-2.5 text-sm text-ink">
            <Check className="mt-0.5 size-4 shrink-0 text-brand-blue" /> {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

const ICONS = { home: ShieldCheck, calendar: CalendarDays, board: KanbanSquare, teams: UsersRound, users: Users, layers: Layers, settings: Settings } as const;

function RoleCard({ name, who, items }: { name: string; who: string; items: [keyof typeof ICONS, string][] }) {
  return (
    <div className="card-hover rounded-[1.5rem] border border-line bg-surface p-6 shadow-[var(--shadow-card)]">
      <div className="font-display text-lg font-semibold tracking-tight">{name}</div>
      <div className="mt-0.5 text-sm text-ink-muted">{who}</div>
      <ul className="mt-5 space-y-1.5">
        {items.map(([icon, label]) => {
          const Icon = ICONS[icon];
          return (
            <li key={label} className="flex items-center gap-2.5 text-sm text-ink-secondary">
              <Icon className="size-4 text-ink-muted" /> {label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BadgeCard({ state, title, text }: { state: "plain" | "verified" | "paid"; title: string; text: string }) {
  const face = <span className="flex size-full items-center justify-center rounded-full bg-chip-sky-bg font-display text-xl font-bold text-chip-sky-text">SJ</span>;
  return (
    <div className="card-hover flex flex-col items-start rounded-[1.5rem] border border-line bg-surface p-7 shadow-[var(--shadow-card)]">
      <span className="relative inline-flex size-20">
        {state === "paid" ? (
          <span className="ring-pro inline-flex size-full rounded-full p-[3px]">
            <span className="inline-flex size-full rounded-full bg-surface p-[3px]">{face}</span>
          </span>
        ) : (
          <span className="inline-flex size-full rounded-full ring-2 ring-line">{face}</span>
        )}
        {state !== "plain" ? (
          <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-surface p-0.5">
            <BadgeCheck className="size-6 fill-brand-blue text-white" />
          </span>
        ) : null}
      </span>
      <div className="mt-6 font-display text-xl font-semibold tracking-tight">{title}</div>
      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{text}</p>
    </div>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-muted">{title}</div>
      <ul className="mt-4 space-y-2.5">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="text-sm font-medium text-ink-secondary transition-colors hover:text-ink">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

