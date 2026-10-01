import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, BadgeCheck, CalendarDays, Mail, Rocket, ShieldCheck, Star, Users } from "lucide-react";
import { getUserProfile } from "@/data/people";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GitHubIcon, GlobeIcon, InstagramIcon, LinkedInIcon, XIcon } from "@/components/ui/social-icons";
import { requireUser } from "@/lib/auth";
import { describeRole, EVENT_STATUS_COLORS, EVENT_STATUS_LABELS } from "@/lib/constants";
import { formatDate, fullName } from "@/lib/utils";

export default async function PublicProfilePage(props: PageProps<"/u/[userId]">) {
  const me = await requireUser();
  const { userId } = await props.params;
  const profile = await getUserProfile(userId);
  if (!profile) notFound();
  const { user, member, roles, ledEvents, stats } = profile;
  const paid = user.memberStatus === "active";
  const verified = !!user.verifiedAt;

  const links = [
    { label: "LinkedIn", href: user.linkedinUrl, Icon: LinkedInIcon },
    { label: "GitHub", href: user.githubUrl, Icon: GitHubIcon },
    { label: "X", href: user.twitterUrl, Icon: XIcon },
    { label: "Instagram", href: user.instagramUrl, Icon: InstagramIcon },
    { label: "Website", href: user.websiteUrl, Icon: GlobeIcon },
  ].filter((l) => l.href);

  // One row of chips that says what this person does in the branch, nothing more.
  const chips: { key: string; label: string; icon: React.ReactNode; href?: string | null }[] = [];
  const seatOrder = (s: string) => (s === "branch" ? 0 : s === "chapter" ? 1 : 2);
  for (const r of roles.filter((x) => x.role === "owner")) chips.push({ key: r.id, label: describeRole(r), icon: <Award />, href: r.href });
  for (const r of roles.filter((x) => x.role === "excom").sort((a, b) => seatOrder(a.scopeType) - seatOrder(b.scopeType))) {
    chips.push({ key: r.id, label: describeRole(r), icon: <Award />, href: r.href });
  }
  for (const r of roles.filter((x) => x.scopeType === "team")) {
    chips.push({ key: r.id, label: describeRole(r), icon: r.role === "lead" ? <Star /> : <Users />, href: r.href });
  }
  if (stats.eventsLed) chips.push({ key: "led", label: `Led ${stats.eventsLed} event${stats.eventsLed === 1 ? "" : "s"}`, icon: <Rocket /> });
  if (verified) chips.push({ key: "ieee", label: paid ? `Paid member${member?.paidThrough ? ` ${member.paidThrough}` : ""}` : "IEEE member", icon: <ShieldCheck /> });

  const school = [user.degreeProgram, user.university?.replace("Sri Lanka Institute of Information Technology", "SLIIT"), user.graduationYear ? `Class of ${user.graduationYear}` : null].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto max-w-3xl">
      <Card className="animate-fade-up">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:p-7">
          <Avatar user={user} size="2xl" className="shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="flex flex-wrap items-center gap-2 text-[1.9rem] leading-tight sm:text-[2.3rem]">
                  {fullName(user)}
                  {verified && paid ? <BadgeCheck className="size-6 shrink-0 fill-brand-blue text-white" aria-label="Verified IEEE member" /> : null}
                </h1>
                {user.handle ? <p className="mt-1 font-mono text-[12px] text-ink-muted">@{user.handle}</p> : null}
              </div>
              {me.id === user.id ? (
                <ButtonLink href="/profile" variant="outline" size="sm" className="shrink-0">
                  Edit
                </ButtonLink>
              ) : null}
            </div>

            {user.headline ? <p className="mt-3 text-[14px] leading-relaxed text-ink-secondary">{user.headline}</p> : null}
            {school ? <p className="mt-1 text-[12.5px] text-ink-muted">{school}</p> : null}

            <div className="mt-4 flex flex-wrap gap-2">
              {links.map(({ label, href, Icon }) => (
                <a key={label} href={href!} target="_blank" rel="noreferrer" aria-label={label} title={label} className="flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-line-strong text-ink-secondary transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-text hover:text-ink">
                  <Icon className="size-4" />
                </a>
              ))}
              <a href={`mailto:${user.email}`} aria-label="Email" title={user.email} className="flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-line-strong text-ink-secondary transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-text hover:text-ink">
                <Mail className="size-4" />
              </a>
            </div>

            {chips.length ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {chips.map((c) => {
                  const chip = (
                    <span className="inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-control)] border border-line-strong bg-raised/50 px-2.5 text-[12px] font-medium text-ink [&_svg]:size-3.5 [&_svg]:text-primary-text">
                      {c.icon} {c.label}
                    </span>
                  );
                  return c.href ? (
                    <Link key={c.key} href={c.href} className="transition-opacity hover:opacity-75">
                      {chip}
                    </Link>
                  ) : (
                    <span key={c.key}>{chip}</span>
                  );
                })}
              </div>
            ) : null}

            {user.bio ? <p className="mt-4 whitespace-pre-line text-[13.5px] leading-relaxed text-ink-secondary">{user.bio}</p> : null}
          </div>
        </div>
      </Card>

      {ledEvents.length ? (
        <Card className="mt-4 animate-fade-up stagger-1">
          <div className="px-4 pb-1 pt-3.5 text-[14px] font-semibold">Events led</div>
          <div className="divide-y divide-line">
            {ledEvents.map((e) => (
              <div key={e.id} className="flex items-center gap-3 px-4 py-2.5 text-[13px]">
                <CalendarDays className="size-4 shrink-0 text-ink-muted" />
                {e.branchSlug ? (
                  <Link href={`/b/${e.branchSlug}/events/${e.id}`} className="min-w-0 flex-1 truncate font-semibold hover:text-primary-text">
                    {e.title}
                  </Link>
                ) : (
                  <span className="min-w-0 flex-1 truncate font-semibold">{e.title}</span>
                )}
                <span className="shrink-0 text-[12px] text-ink-muted">{formatDate(e.startsAt, "d MMM")}</span>
                <Badge color={EVENT_STATUS_COLORS[e.status]} size="xs">
                  {EVENT_STATUS_LABELS[e.status]}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
