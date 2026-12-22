import { ClipboardList, FileText, HeartHandshake, Mail } from "lucide-react";
import { hoursOf } from "@/data/stats";
import { getRegistry, getVolunteerRecord, listMyLetters, listPastPositions } from "@/data/volunteering";
import { HoursCard } from "@/components/features/volunteer/hours-card";
import { PrintedNameNotice } from "@/components/features/volunteer/printed-name-notice";
import { Positions } from "@/components/features/volunteer/positions";
import { Engagements, SideCards } from "@/components/features/volunteer/record";
import { buttonVariants, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getBranchContext } from "@/lib/branch-context";
import { printedName } from "@/lib/pdf-text";
import { pluralize } from "@/lib/utils";
import { currentYear } from "@/lib/year";

/** A volunteer's own record: hours against the goal, positions, events, and what it all added up to. */
export default async function VolunteerPage({ params }: PageProps<"/b/[slug]/volunteer">) {
  const { slug } = await params;
  const { branch, user, base } = await getBranchContext(slug);

  // The branch's shared account is not a person, so it has no record of its own.
  if (user.isOwner) {
    return (
      <>
        <PageHeader title="My volunteering" />
        <Card>
          <EmptyState icon={<HeartHandshake />} title="This page is for people" description="The Student Branch account does not volunteer. Open someone's profile from People to see their record." action={<ButtonLink href={`${base}/members`}>Open People</ButtonLink>} />
        </Card>
      </>
    );
  }

  const year = currentYear(branch.yearStartMonth);
  const [record, former, hours, registry, letters, name] = await Promise.all([
    getVolunteerRecord(user.id, branch.id),
    listPastPositions(user.id, branch.id),
    hoursOf(user.id, branch.id, year),
    getRegistry(branch.id, user.id),
    listMyLetters(branch.id, user.id),
    printedName(user),
  ]);
  const due = record.feedbackDue;

  return (
    <>
      <PageHeader
        title="My volunteering"
        actions={
          <a href={`/api/record/${user.id}?branch=${branch.slug}`} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline" })}>
            <FileText /> Download my record
          </a>
        }
      />

      <div className="space-y-4">
        {registry.invites.length ? (
          <Notice
            icon={<Mail />}
            title={`You have ${pluralize(registry.invites.length, "invitation")} to join an event`}
            action={
              <ButtonLink href={`${base}/registry`} size="sm">
                Answer
              </ButtonLink>
            }
          >
            {registry.invites.map((i) => i.event.title).join(" · ")}
          </Notice>
        ) : null}
        {due.length ? (
          <Notice
            tone="warning"
            icon={<ClipboardList />}
            title={`${pluralize(due.length, "event")} waiting for your feedback`}
            action={
              <ButtonLink href={`${base}/volunteer/feedback/${due[0].event.id}`} size="sm">
                {due.length === 1 ? "Share feedback" : "Start with the latest"}
              </ButtonLink>
            }
          >
            Hours only count once you say what you did.
          </Notice>
        ) : null}
        <PrintedNameNotice name={name} what="Your PDFs" />
        <HoursCard hours={hours} pending={record.insights.pendingHours} goal={branch.hoursGoal} yearLabel={year.label} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Positions current={record.standing} past={former} />
          <Engagements record={record} letters={letters} base={base} canPrint={record.past.length > 1} />
        </div>
        <aside className="min-w-0">
          <SideCards record={record} startMonth={branch.yearStartMonth} />
        </aside>
      </div>
    </>
  );
}

export const metadata = { title: "My volunteering" };
