import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, BadgeCheck, CalendarDays, Crown, Flag, GraduationCap, Mail, Medal, Rocket, ShieldCheck, Sparkles, Star, Users } from "lucide-react";
import { getUserProfile } from "@/data/people";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { GitHubIcon, GlobeIcon, InstagramIcon, LinkedInIcon, XIcon } from "@/components/ui/social-icons";
import { requireUser } from "@/lib/auth";
import { EVENT_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_TYPE_LABELS, MEMBERSHIP_STATUS_LABELS, ROLE_COLORS, ROLE_LABELS, societyShort } from "@/lib/constants";
import { cn, formatDate, fullName } from "@/lib/utils";

export default async function PublicProfilePage(props: PageProps<"/u/[userId]">) {
  const me = await requireUser();
  const { userId } = await props.params;
  const profile = await getUserProfile(userId);
  if (!profile) notFound();
  const { user, member, roles, ledEvents, stats } = profile;
  const positions = roles.filter((r) => r.role === "admin" || r.role === "manager");
  const teams = roles.filter((r) => r.scopeType === "team");
  const paid = user.memberStatus === "active";
  const verified = !!user.verifiedAt;
  const societies = (member?.societies ?? "").split(",").map((s) => s.trim()).filter(Boolean);

  const socials = [
    { label: "LinkedIn", href: user.linkedinUrl, Icon: LinkedInIcon },
    { label: "GitHub", href: user.githubUrl, Icon: GitHubIcon },
    { label: "X", href: user.twitterUrl, Icon: XIcon },
    { label: "Instagram", href: user.instagramUrl, Icon: InstagramIcon },
    { label: "Website", href: user.websiteUrl, Icon: GlobeIcon },
  ].filter((s) => s.href);

  // Achievement-style chips derived from real facts.
  const chips: { label: string; icon: React.ReactNode; tone: string }[] = [];
  if (verified) chips.push({ label: "IEEE member", icon: <ShieldCheck />, tone: "bg-chip-sky-bg text-chip-sky-text" });
  if (paid) chips.push({ label: `Verified · paid ${member?.paidThrough ?? ""}`.trim(), icon: <BadgeCheck />, tone: "brand-gradient-cool text-white" });
  else if (verified && member) chips.push({ label: MEMBERSHIP_STATUS_LABELS[member.status], icon: <Flag />, tone: "bg-chip-amber-bg text-chip-amber-text" });
  if (user.isOwner) chips.push({ label: "Platform admin", icon: <Crown />, tone: "bg-chip-magenta-bg text-chip-magenta-text" });
  if (positions.some((p) => p.role === "admin")) chips.push({ label: "ExCom", icon: <Award />, tone: "bg-chip-indigo-bg text-chip-indigo-text" });
  if (positions.some((p) => p.role === "manager")) chips.push({ label: "Chapter officer", icon: <Medal />, tone: "bg-chip-purple-bg text-chip-purple-text" });
  if (teams.some((t) => t.role === "lead")) chips.push({ label: "Team lead", icon: <Star />, tone: "bg-chip-cyan-bg text-chip-cyan-text" });
  if (stats.eventsLed) chips.push({ label: `Led ${stats.eventsLed} event${stats.eventsLed === 1 ? "" : "s"}`, icon: <Rocket />, tone: "bg-chip-orange-bg text-chip-orange-text" });
  if (stats.tasksDone >= 5) chips.push({ label: "Gets things done", icon: <Sparkles />, tone: "bg-chip-mint-bg text-chip-mint-text" });
  if (member?.grade) chips.push({ label: member.grade, icon: <GraduationCap />, tone: "bg-chip-zinc-bg text-chip-zinc-text" });

  const school = [user.degreeProgram, user.university?.replace("Sri Lanka Institute of Information Technology", "SLIIT"), user.graduationYear ? `Class of ${user.graduationYear}` : null].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto max-w-4xl">
      <Card className="overflow-hidden animate-fade-up">
        <div className={cn("h-24 md:h-28", paid ? "brand-gradient" : "bg-[linear-gradient(120deg,#e6eeff,#f3f6ff_45%,#fff0e3)]")} />
        <CardContent className="relative px-5 pb-5 md:px-6">
          <div className="-mt-12 flex flex-col gap-3 md:flex-row md:items-end">
            <Avatar user={user} size="2xl" className="shrink-0" />
            <div className="min-w-0 flex-1 md:pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[1.6rem] md:text-[1.85rem]">{fullName(user)}</h1>
                {verified && paid ? <BadgeCheck className="size-6 fill-brand-blue text-white" aria-label="Verified IEEE member" /> : null}
              </div>
              <div className="mt-0.5 text-[13px] text-ink-muted">{user.handle ? `@${user.handle}` : user.email}</div>
            </div>
            {me.id === user.id ? (
              <ButtonLink href="/profile" variant="outline" pill className="self-start md:self-auto">
                Edit profile
              </ButtonLink>
            ) : null}
          </div>

          {user.headline ? <p className="mt-3 max-w-2xl text-[13.5px] leading-relaxed text-ink">{user.headline}</p> : null}
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-secondary">
            {school ? (
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="size-4 text-ink-muted" /> {school}
              </span>
            ) : null}
            <a href={`mailto:${user.email}`} className="inline-flex items-center gap-1.5 hover:text-primary-text">
              <Mail className="size-4 text-ink-muted" /> {user.email}
            </a>
          </div>

          {socials.length ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {socials.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href!}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  title={label}
                  className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface text-ink-secondary shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:border-line-strong hover:text-ink hover:shadow-[var(--shadow-lift)]"
                >
                  <Icon className="size-4" />
                </a>
              ))}
            </div>
          ) : null}

          {chips.length ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {chips.map((c) => (
                <span key={c.label} className={cn("inline-flex h-7 items-center gap-1.5 rounded-full border border-line/60 px-2.5 text-[12px] font-semibold shadow-[var(--shadow-card)] [&_svg]:size-3.5", c.tone)}>
                  {c.icon} {c.label}
                </span>
              ))}
            </div>
          ) : null}

          {societies.length ? (
            <div className="mt-3 flex flex-wrap items-center gap-1">
              <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">Societies</span>
              {societies.map((s) => (
                <Badge key={s} outline title={s}>
                  {societyShort(s)}
                </Badge>
              ))}
            </div>
          ) : null}

          {user.bio ? <p className="mt-4 max-w-2xl whitespace-pre-line text-[13.5px] leading-relaxed text-ink-secondary">{user.bio}</p> : null}
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MiniStat label="Events led" value={stats.eventsLed} />
        <MiniStat label="Tasks done" value={stats.tasksDone} />
        <MiniStat label="Teams" value={stats.teams} />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card className="animate-fade-up stagger-1">
          <CardHeader title="Positions" icon={<Award />} />
          <CardContent className="space-y-3 pt-0">
            {positions.length ? (
              positions.map((r) => (
                <div key={r.id} className="flex items-start gap-3">
                  <Badge color={ROLE_COLORS[r.role]} className="mt-0.5">
                    {r.positionTitle ?? ROLE_LABELS[r.role]}
                  </Badge>
                  <div className="min-w-0 text-sm">
                    {r.href ? (
                      <Link href={r.href} className="font-semibold hover:text-primary-text">
                        {r.scopeName}
                      </Link>
                    ) : (
                      <span className="font-semibold">{r.scopeName}</span>
                    )}
                    {r.termStart || r.termEnd ? (
                      <div className="text-xs text-ink-muted">
                        {formatDate(r.termStart)} – {formatDate(r.termEnd)}
                      </div>
                    ) : null}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-ink-secondary">No officer positions yet.</p>
            )}
          </CardContent>
        </Card>

        <Card className="animate-fade-up stagger-2">
          <CardHeader title="Teams" icon={<Users />} />
          <CardContent className="flex flex-wrap gap-2 pt-0">
            {teams.length ? (
              teams.map((r) =>
                r.href ? (
                  <Link key={r.id} href={r.href}>
                    <Badge color={r.role === "lead" ? "cyan" : "zinc"} size="md">
                      {r.scopeName}
                      {r.role === "lead" ? " · Lead" : ""}
                    </Badge>
                  </Link>
                ) : (
                  <Badge key={r.id} size="md">
                    {r.scopeName}
                  </Badge>
                ),
              )
            ) : (
              <p className="text-sm text-ink-secondary">Not on a team yet.</p>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2 animate-fade-up stagger-3">
          <CardHeader title="Events led" icon={<CalendarDays />} />
          <CardContent className="divide-y divide-line p-0">
            {ledEvents.length ? (
              ledEvents.map((e) => (
                <div key={e.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-hover text-ink-muted">
                    <CalendarDays className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    {e.branchSlug ? (
                      <Link href={`/b/${e.branchSlug}/events/${e.id}`} className="block truncate font-semibold hover:text-primary-text">
                        {e.title}
                      </Link>
                    ) : (
                      <span className="block truncate font-semibold">{e.title}</span>
                    )}
                    <span className="text-xs text-ink-muted">
                      {EVENT_TYPE_LABELS[e.type]} · {formatDate(e.startsAt)}
                    </span>
                  </div>
                  <Badge color={EVENT_STATUS_COLORS[e.status]}>{EVENT_STATUS_LABELS[e.status]}</Badge>
                </div>
              ))
            ) : (
              <p className="px-4 py-4 text-sm text-ink-secondary">Has not led an event yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 shadow-[var(--shadow-card)] animate-fade-up">
      <div className="font-display text-xl font-bold tracking-tight">{value}</div>
      <div className="text-[11.5px] font-semibold text-ink-muted">{label}</div>
    </div>
  );
}
