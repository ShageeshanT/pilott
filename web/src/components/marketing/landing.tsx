import * as React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck, Check } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Logo, LogoMark } from "@/components/ui/logo";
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

      {/* Hero: centred and quiet, the mark first */}
      <section id="hero" className="px-4 pb-10 pt-32 sm:px-6 sm:pt-40">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <LogoMark size="xl" className="animate-fade-in" />
          <h1 className="mt-8 text-[2.7rem] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[4.1rem] animate-fade-up">
            Your student branch,
            <br className="hidden sm:block" /> <span className="brand-text">on autopilot.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[16.5px] leading-relaxed text-ink-secondary sm:text-[18px] animate-fade-up stagger-2">
            Members verified against the IEEE roster, chapters and teams in one place, and events with a board that stays simple.
          </p>
          <div className="mt-9 flex w-full max-w-md flex-col gap-3 sm:flex-row animate-fade-up stagger-3">
            <ButtonLink href="/signup" variant="gradient" size="xl" className="flex-1">
              Create your account <ArrowRight />
            </ButtonLink>
            <ButtonLink href="/login" variant="outline" size="xl" className="flex-1">
              Sign in
            </ButtonLink>
          </div>
        </div>

        {/* Live numbers from the branch */}
        <div className="mx-auto mt-16 max-w-5xl rounded-[32px] bg-surface p-3 animate-fade-up stagger-4 sm:p-4">
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Reading value={stats.members} label="IEEE members on the roster" />
            <Reading value={paidPct} suffix="%" label="Memberships paid" />
            <Reading value={stats.chapters} label="Chapters and affinity groups" />
            <Reading value={stats.upcoming} label="Events coming up" />
          </dl>
          <div className="px-3 pb-2 pt-6 sm:px-5">
            <RouteStrip />
          </div>
        </div>
      </section>

      {/* Logos */}
      <section className="px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <p className="text-center text-[13.5px] font-medium text-ink-muted">The branch and its chapters</p>
          <LogoMarquee className="mt-7" />
        </div>
      </section>

      <Band id="how">
        <SectionHeading title="Three loops keep the branch flying." description="Each one runs on its own rhythm. Pilott keeps them turning so nobody has to chase a spreadsheet." />
        <Loops />
      </Band>

      <Band id="structure">
        <SectionHeading title="Everything hangs off the branch." description="Student Branch, then the ExCom, then chapters with their own ExCom, then events with a committee and teams. Nothing gets lost between levels." />
        <StructureDiagram />
      </Band>

      <Band id="roles">
        <SectionHeading title="Everyone sees just what they need." description="A volunteer never has to look at admin screens. Each committee gets the extra tools only for its own level, the moment they are appointed." />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {ROLES.map((r, i) => (
            <div key={r.name} className="flex flex-col rounded-[28px] bg-surface p-6 transition-colors duration-300 hover:bg-raised/70">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-primary-bg px-3 py-1 text-[12.5px] font-medium text-primary-text">{r.tag}</span>
                {/* Access level: one more bar lit at each step up. */}
                <span className="flex items-end gap-1" aria-hidden>
                  {ROLES.map((_, j) => (
                    <span key={j} className={cn("w-1.5 rounded-full", j <= i ? "bg-primary" : "bg-line-strong")} style={{ height: 6 + j * 3 }} />
                  ))}
                </span>
              </div>
              <h3 className="mt-6 text-[1.45rem] font-semibold tracking-[-0.02em]">{r.name}</h3>
              <p className="mt-1 text-[13.5px] text-ink-muted">{r.who}</p>
              <ul className="mt-5 space-y-2.5">
                {r.items.map((it) => (
                  <li key={it} className="flex items-start gap-2.5 text-[14px] text-ink-secondary">
                    <span className="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-raised">
                      <Check className="size-3 text-primary-text" strokeWidth={2.5} />
                    </span>
                    {it}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Band>

      <Band id="profiles">
        <div className="grid items-center gap-10 lg:grid-cols-[0.85fr_1.15fr]">
          <SectionHeading align="left" className="mb-0" title="A profile that shows who is really a member." description="Verification is automatic. Paid members get the Pilott ring; everyone gets a clean public profile with their roles." />
          <div className="space-y-2 rounded-[32px] bg-surface p-3 sm:p-4">
            {BADGES.map((b) => (
              <div key={b.state} className="flex items-center gap-5 rounded-3xl bg-raised/60 p-5 transition-colors duration-300 hover:bg-raised">
                <Face state={b.state} />
                <div className="min-w-0">
                  <div className="text-[1.1rem] font-semibold">{b.title}</div>
                  <p className="mt-1 text-[14px] leading-relaxed text-ink-secondary">{b.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Band>

      {/* CTA */}
      <section className="px-4 pb-20 pt-6 sm:px-6 md:pb-28">
        <div className="mx-auto flex max-w-5xl flex-col items-center rounded-[36px] bg-surface px-6 py-16 text-center sm:py-20">
          <LogoMark size="lg" />
          <h2 className="mt-7 text-[2.3rem] font-semibold tracking-[-0.03em] sm:text-[3rem]">Ready to fly?</h2>
          <p className="mt-3 max-w-md text-[16px] leading-relaxed text-ink-secondary">Sign up with the email on your IEEE account and you are verified before you finish reading this.</p>
          <div className="mt-9 flex w-full max-w-md flex-col gap-3 sm:flex-row">
            <ButtonLink href="/signup" variant="gradient" size="xl" className="flex-1">
              Create your account <ArrowRight />
            </ButtonLink>
            <ButtonLink href="/login" variant="outline" size="xl" className="flex-1">
              Sign in
            </ButtonLink>
          </div>
        </div>
      </section>

      <footer className="px-4 sm:px-6">
        <div className="mx-auto max-w-[78rem] border-t border-line">
          <div className="grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <Logo height={28} />
              <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-ink-secondary">The calm way to run an IEEE student branch. Built for the IEEE Student Branch of SLIIT, Malabe.</p>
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
          <div className="flex flex-col gap-2 border-t border-line py-6 text-[12.5px] text-ink-muted md:flex-row md:items-center md:justify-between">
            <span>© 2026 Pilott</span>
            <span>Independent of IEEE · IEEE is a trademark of the Institute of Electrical and Electronics Engineers</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** One section of the page. */
function Band({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 px-4 py-16 sm:px-6 md:py-24">
      <div className="mx-auto max-w-[78rem]">{children}</div>
    </section>
  );
}

function SectionHeading({ title, description, align = "center", className }: { title: string; description?: string; align?: "center" | "left"; className?: string }) {
  return (
    <div className={cn("mb-10 max-w-2xl md:mb-12", align === "center" && "mx-auto text-center", className)}>
      <h2 className="text-[2.1rem] font-semibold leading-[1.1] tracking-[-0.03em] md:text-[2.8rem]">{title}</h2>
      {description ? <p className="mt-4 text-[15.5px] leading-relaxed text-ink-secondary md:text-[16.5px]">{description}</p> : null}
    </div>
  );
}

/** A number that counts up once on load. Screen readers get the final value straight away. */
function Reading({ value, suffix, label }: { value: number; suffix?: string; label: string }) {
  return (
    <div className="rounded-3xl bg-raised/70 px-5 py-5 sm:py-6">
      <dd className="text-[2.4rem] font-semibold leading-none tracking-[-0.03em] sm:text-[2.8rem]">
        <span className="sr-only">
          {value}
          {suffix}
        </span>
        <span aria-hidden className="count-up tabular-nums" style={{ "--to": value } as React.CSSProperties} />
        {suffix ? <span aria-hidden>{suffix}</span> : null}
      </dd>
      <dt className="mt-3 text-[13px] leading-snug text-ink-muted">{label}</dt>
    </div>
  );
}

function Face({ state }: { state: "plain" | "verified" | "paid" }) {
  const face = <span className="flex size-full items-center justify-center rounded-full bg-chip-sky-bg text-[15px] font-semibold text-chip-sky-text">SJ</span>;
  return (
    <span className="relative inline-flex size-16 shrink-0">
      {state === "paid" ? (
        <span className="ring-pro inline-flex size-full rounded-full p-[3px]">
          <span className="inline-flex size-full rounded-full bg-raised p-[3px]">{face}</span>
        </span>
      ) : (
        <span className="inline-flex size-full rounded-full p-[3px]">{face}</span>
      )}
      {state !== "plain" ? (
        <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-raised p-0.5">
          <BadgeCheck className="size-5 fill-brand-blue text-white" />
        </span>
      ) : null}
    </span>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <div className="text-[13px] font-medium text-ink-muted">{title}</div>
      <ul className="mt-4 space-y-2.5">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="group inline-flex items-center gap-1 text-[14px] font-medium text-ink-secondary transition-colors hover:text-ink">
              {label}
              <ArrowUpRight className="size-3.5 -translate-x-1 opacity-0 transition-[opacity,transform] duration-300 ease-[var(--ease-glide)] group-hover:translate-x-0 group-hover:opacity-100" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
