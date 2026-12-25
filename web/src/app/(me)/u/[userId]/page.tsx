import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, BadgeCheck, CalendarDays, HeartHandshake, Mail, Rocket, ShieldCheck, Star, Users } from "lucide-react";
import { getUserProfile } from "@/data/people";
import { getVolunteerRecord } from "@/data/volunteering";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GitHubIcon, GlobeIcon, InstagramIcon, LinkedInIcon, XIcon } from "@/components/ui/social-icons";
import { requireUser } from "@/lib/auth";
import { describeRole, EVENT_STATUS_COLORS, EVENT_STATUS_LABELS } from "@/lib/constants";
import { RANK, rankOf } from "@/lib/permissions";
import { formatDate, fullName, pluralize } from "@/lib/utils";

export default async function PublicProfilePage(props: PageProps<"/u/[userId]">) {
  const me = await requireUser();
  const { userId } = await props.params;
  const profile = await getUserProfile(userId);
  if (!profile) notFound();
  const myRank = me.isOwner ? RANK.owner : Math.max(0, ...me.roles.map(rankOf));
  if (me.id !== profile.user.id && myRank <= RANK.volunteer) notFound();
  const { user, member, roles, ledEvents, stats, branches } = profile;
  // The volunteering record across every branch the person is in. Only verified work shows hours and skills.
  const record = await getVolunteerRecord(user.id);
  const experiences = [...record.active, ...record.past];
  const slugOf = new Map(branches.map((b) => [b.id, b.slug]));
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

  const school = [user.degreeProgram, user.university?.replace("Sri Lanka Institute of Information Technology", "SLIIT"), user.graduationYear ? `Class of ${user.graduationYear}` : null].filter(Boolean).join("·");

  return (
    <div className="mx-auto max-w-3xl">
      <Card>
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:p-7">
          <Avatar user={user} size="2xl" className="shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="flex flex-wrap items-center gap-2 text-[1.9rem] leading-tight sm:text-[2.3rem]">
                  {fullName(user)}
                  {verified && paid ? <BadgeCheck className="size-6 shrink-0 fill-brand-blue text-white" aria-label="Verified IEEE member" /> : null}
                </h1>
                {user.handle ? <p className="mt-1 text-[12px] text-ink-muted">@{user.handle}</p> : null}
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
                <a key={label} href={href!} target="_blank" rel="noreferrer" aria-label={label} title={label} className="flex size-9 items-center justify-center rounded-2xl text-ink-secondary transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-text hover:text-ink bg-raised/60">
                  <Icon className="size-4" />
                </a>
              ))}
              <a href={`mailto:${user.email}`} aria-label="Email" title={user.email} className="flex size-9 items-center justify-center rounded-2xl text-ink-secondary transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-text hover:text-ink bg-raised/60">
                <Mail className="size-4" />
              </a>
            </div>

            {chips.length ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {chips.map((c) => {
                  const chip = (
                    <span className="inline-flex h-7 items-center gap-1.5 rounded-2xl bg-raised/50 px-2.5 text-[12px] font-medium text-ink [&_svg]:size-3.5 [&_svg]:text-primary-text">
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

      {experiences.length || record.awards.length ? (
        <Card className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 pb-1 pt-3.5">
            <span className="text-[14px] font-semibold">Volunteering</span>
            <span className="text-[12.5px] text-ink-muted">
              {[
                pluralize(record.past.length, "event"),
                record.insights.totalHours ? `${pluralize(record.insights.totalHours, "verified hour")}` : null,
                record.awards.length ? pluralize(record.awards.length, "award") : null,
              ]
                .filter(Boolean)
                .join("·")}
            </span>
          </div>
          {record.insights.skills.length || record.awards.length ? (
            <div className="flex flex-wrap gap-1.5 px-4 pb-2 pt-1.5">
              {record.awards.map((a) => (
                <Badge key={a.id} color="amber" size="xs">
                  <Award /> {a.title}
                </Badge>
              ))}
              {record.insights.skills.map((s) => (
                <Badge key={s} color="cyan" size="xs">
                  {s}
                </Badge>
              ))}
            </div>
          ) : null}
          <div className="divide-y divide-line">
            {experiences.map((e) => {
              const slug = slugOf.get(e.event.branchId);
              const over = e.event.status === "completed" || e.event.status === "reported";
              return (
                <div key={e.event.id} className="flex items-center gap-3 px-4 py-2.5 text-[13px]">
                  <HeartHandshake className="size-4 shrink-0 text-ink-muted" />
                  <span className="min-w-0 flex-1 truncate">
                    {slug ? (
                      <Link href={`/b/${slug}/events/${e.event.id}`} className="font-semibold hover:text-primary-text">
                        {e.event.title}
                      </Link>
                    ) : (
                      <span className="font-semibold">{e.event.title}</span>
                    )}
                    <span className="text-ink-muted"> · {e.role}</span>
                  </span>
                  <span className="shrink-0 text-[12px] text-ink-muted">{formatDate(e.event.startsAt, "d MMM yyyy")}</span>
                  <Badge color={e.feedback?.status === "verified" ? "mint" : over ? "zinc" : "sky"} size="xs">
                    {e.feedback?.status === "verified" ? `Verified · ${e.feedback.hours} h` : over ? "Completed" : "Active"}
                  </Badge>
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}

      {ledEvents.length ? (
        <Card className="mt-4">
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
