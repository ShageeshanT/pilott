import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, FileText, Mail } from "lucide-react";
import { getUserProfile } from "@/data/people";
import { hoursOf } from "@/data/stats";
import { getVolunteerRecord, listPastPositions, type Engagement } from "@/data/volunteering";
import { EarnedBadges, earnedBadges } from "@/components/features/volunteer/badges";
import { HoursBar } from "@/components/features/volunteer/hours-card";
import { Positions } from "@/components/features/volunteer/positions";
import { CertificateLink } from "@/components/features/volunteer/record";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/page-header";
import { GitHubIcon, GlobeIcon, InstagramIcon, LinkedInIcon, XIcon } from "@/components/ui/social-icons";
import { requireUser } from "@/lib/auth";
import { awardPeriod, DONE_EVENT_STATUSES, OPEN_EVENT_STATUSES } from "@/lib/constants";
import { noDate } from "@/lib/event-places";
import { branchIdsOf, branchRank, canManageBranch, isInBranch, RANK } from "@/lib/permissions";
import { formatDate, fullName, pluralize } from "@/lib/utils";
import { currentYear, STANDING_COLORS, STANDING_LABELS, standingOf } from "@/lib/year";

export const metadata = { title: "Profile" };

/** Events shown before the older ones fold away. */
const RECENT = 8;

export default async function PublicProfilePage(props: PageProps<"/u/[userId]">) {
  const me = await requireUser();
  const { userId } = await props.params;
  const profile = await getUserProfile(userId);
  if (!profile) notFound();
  const { user, member, branches, roles } = profile;
  const self = me.id === user.id;
  // Profiles are for people in a branch. An account that is in none, or was taken out, sees only its own.
  if (!self && !me.isOwner && !branchIdsOf(me).length) notFound();
  // A sign-up nobody confirmed may carry someone else's name. Only the Student Branch account sees those.
  if (!self && !me.isOwner && !user.emailVerifiedAt && !roles.some((r) => r.assignedById)) notFound();
  const paid = user.memberStatus === "active";
  const verified = !!user.verifiedAt;
  // An address is only for the person and for the ExCom of a branch they are both in.
  const mayEmail = self || branches.some((b) => branchRank(me, b.id) >= RANK.chapterExcom);

  const links = [
    { label: "LinkedIn", href: user.linkedinUrl, Icon: LinkedInIcon },
    { label: "GitHub", href: user.githubUrl, Icon: GitHubIcon },
    { label: "X", href: user.twitterUrl, Icon: XIcon },
    { label: "Instagram", href: user.instagramUrl, Icon: InstagramIcon },
    { label: "Website", href: user.websiteUrl, Icon: GlobeIcon },
    { label: "Email", href: mayEmail ? `mailto:${user.email}` : null, Icon: Mail },
  ].filter((l) => l.href);

  // The branch's shared account is not a person: no hours, no positions.
  const [record, former, hours] = user.isOwner
    ? [null, [], []]
    : await Promise.all([getVolunteerRecord(user.id), listPastPositions(user.id), Promise.all(branches.map((b) => hoursOf(user.id, b.id, currentYear(b.yearStartMonth))))]);

  const school = [user.degreeProgram, user.university?.replace("Sri Lanka Institute of Information Technology", "SLIIT"), user.graduationYear ? `Class of ${user.graduationYear}` : null].filter(Boolean).join(" · ");
  // An event nobody has approved yet is not part of anyone's record.
  const events = record ? [...record.active.filter((e) => OPEN_EVENT_STATUSES.includes(e.event.status)), ...record.past] : [];

  return (
    <div className="max-w-3xl space-y-4">
      <Card className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:p-7">
        <Avatar user={user} size="2xl" className="shrink-0" />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="break-words text-[1.6rem] leading-tight sm:text-[2rem]">{fullName(user)}</h1>
              {user.handle ? <p className="mt-1 break-words text-[12.5px] text-ink-muted">@{user.handle}</p> : null}
            </div>
            {self ? (
              // Beside the photo on a phone, so a long name keeps the whole width.
              <ButtonLink href="/profile" variant="outline" size="sm" className="shrink-0 max-sm:absolute max-sm:right-5 max-sm:top-5">
                Edit
              </ButtonLink>
            ) : null}
          </div>
          {user.headline ? <p className="break-words text-[14px] leading-relaxed text-ink-secondary">{user.headline}</p> : null}
          {school ? <p className="break-words text-[12.5px] text-ink-muted">{school}</p> : null}
          {user.isOwner ? <Badge color="indigo">Student Branch account</Badge> : null}
          {verified ? (
            <Badge color={paid ? "mint" : "zinc"}>
              <BadgeCheck /> {paid ? `Paid IEEE member${member?.paidThrough ? ` ${member.paidThrough}` : ""}` : "IEEE member"}
            </Badge>
          ) : null}
          {links.length ? (
            <div className="flex flex-wrap gap-2">
              {links.map(({ label, href, Icon }) => (
                <a key={label} href={href!} {...(label === "Email" ? { title: user.email } : { target: "_blank", rel: "noreferrer", title: label })} aria-label={label} className={buttonVariants({ variant: "outline", size: "icon" })}>
                  <Icon className="size-4" />
                </a>
              ))}
            </div>
          ) : null}
          {user.bio ? <p className="whitespace-pre-line break-words text-[13.5px] leading-relaxed text-ink-secondary">{user.bio}</p> : null}
          {record ? <EarnedBadges badges={earnedBadges(record, former)} /> : null}
        </div>
      </Card>

      {record ? (
        <>
          <Card>
            <dl className="grid grid-cols-3 divide-x divide-line py-4 text-center">
              {(
                [
                  ["Verified hours", record.insights.totalHours],
                  ["Finished events", record.past.length],
                  ["Awards", record.awards.length],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse px-2">
                  <dt className="text-[12.5px] text-ink-secondary">{label}</dt>
                  <dd className="text-[1.5rem] font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {branches.map((b, i) => {
            const standing = standingOf(hours[i], b.hoursGoal);
            return (
              <Card key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-3 px-5 py-4">
                <div className="min-w-0 flex-1 basis-44">
                  <h2 className="break-words text-[14.5px]">{b.name}</h2>
                  <p className="text-[12.5px] text-ink-muted">
                    {hours[i]} of {pluralize(b.hoursGoal, "hour")} in {currentYear(b.yearStartMonth).label}
                  </p>
                </div>
                <Badge color={STANDING_COLORS[standing]}>{STANDING_LABELS[standing]}</Badge>
                {self || canManageBranch(me, b.id) ? (
                  <a href={`/api/record/${user.id}?branch=${b.slug}`} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline", size: "sm", className: "max-sm:order-last" })}>
                    <FileText /> Download record
                  </a>
                ) : null}
                <HoursBar hours={hours[i]} goal={b.hoursGoal} className="w-full" />
              </Card>
            );
          })}

          <Positions current={record.standing} past={former} />

          <Card>
            <CardHeader title="Events" />
            {events.length ? (
              <>
                <EventRows events={events.slice(0, RECENT)} branches={branches} canOpen={(id) => isInBranch(me, id)} />
                {events.length > RECENT ? (
                  <details className="group border-t border-line">
                    <summary className="flex min-h-10 cursor-pointer select-none items-center px-5 py-2 text-[13px] font-medium text-primary-text marker:content-none [&::-webkit-details-marker]:hidden">
                      <span className="group-open:hidden">Show {events.length - RECENT} more</span>
                      <span className="hidden group-open:inline">Show fewer</span>
                    </summary>
                    <EventRows events={events.slice(RECENT)} branches={branches} canOpen={(id) => isInBranch(me, id)} />
                  </details>
                ) : null}
              </>
            ) : (
              <EmptyState className="pt-2" title="No events yet" description={self ? "Join an open event and it shows here." : `${user.firstName} has not worked on an event yet.`} />
            )}
          </Card>

          {record.insights.skills.length ? (
            <Card>
              <CardHeader title="Skills" />
              <CardContent className="flex flex-wrap gap-1.5 pb-4 pt-0">
                {record.insights.skills.map((s) => (
                  <Badge key={s} color="cyan">
                    {s}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {record.awards.length ? (
            <Card>
              <CardHeader title="Awards" />
              <ul className="divide-y divide-line pb-1.5">
                {record.awards.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 px-5 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[14px] font-semibold">{a.title}</p>
                      <p className="text-[12.5px] text-ink-muted">{awardPeriod(a.periodMonth, a.periodYear, branches.find((b) => b.id === a.branchId)?.yearStartMonth ?? 1)}</p>
                    </div>
                    {self || canManageBranch(me, a.branchId) ? <CertificateLink awardId={a.id} title={a.title} /> : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function EventRows({ events, branches, canOpen }: { events: Engagement[]; branches: { id: string; slug: string }[]; canOpen: (branchId: string) => boolean }) {
  return (
    <ul className="divide-y divide-line pb-1.5">
      {events.map((e) => {
        const slug = canOpen(e.event.branchId) ? branches.find((b) => b.id === e.event.branchId)?.slug : undefined;
        const over = DONE_EVENT_STATUSES.includes(e.event.status);
        const hours = e.feedback?.status === "verified" ? e.feedback.hours : null;
        const row = (
          <>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 break-words text-[14px] font-semibold">{e.event.title}</span>
              <span className="block break-words text-[12.5px] text-ink-muted">{[e.role, e.event.startsAt ? formatDate(e.event.startsAt) : noDate(e.event.status)].join(" · ")}</span>
            </span>
            <Badge color={hours != null ? "mint" : over ? "zinc" : "sky"} size="xs" className="shrink-0">
              {hours != null ? pluralize(hours, "hour") : over ? "Finished" : "Now"}
            </Badge>
          </>
        );
        const cls = "flex min-h-11 items-center gap-3 px-5 py-2.5";
        return (
          <li key={e.event.id}>
            {slug ? (
              <Link href={`/b/${slug}/events/${e.event.id}`} className={`${cls} transition-colors hover:bg-hover`}>
                {row}
              </Link>
            ) : (
              <div className={cls}>{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
