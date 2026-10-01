import { ClipboardList, Mail } from "lucide-react";
import { getRegistry, getVolunteerRecord } from "@/data/volunteering";
import { EngagementTimeline, Insights, SummaryBox } from "@/components/features/volunteer/record";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { getBranchContext } from "@/lib/branch-context";
import { pluralize } from "@/lib/utils";

/** A volunteer's own record: who they are, the OCs they are on, what they have done, and what it added up to. */
export default async function VolunteerPage({ params }: PageProps<"/b/[slug]/volunteer">) {
  const { slug } = await params;
  const { branch, user, base } = await getBranchContext(slug);
  const [record, registry] = await Promise.all([getVolunteerRecord(user.id, branch.id), getRegistry(branch.id, user.id)]);
  const due = record.feedbackDue.length;

  return (
    <>
      <SummaryBox user={user} slots={record.slots} />

      {registry.invites.length ? (
        <Notice
          className="mt-4"
          icon={<Mail />}
          title={`You have ${pluralize(registry.invites.length, "invitation")} to join an OC`}
          action={
            <ButtonLink href={`${base}/registry`} size="sm">
              Open the registry
            </ButtonLink>
          }
        >
          {registry.invites.map((i) => i.event.title).join(" · ")}
        </Notice>
      ) : null}

      {due ? (
        <Notice className="mt-4" tone="warning" icon={<ClipboardList />} title={`${pluralize(due, "event")} waiting for your feedback`}>
          Completed events only count on your record once you share what you did. Find them under “Past experiences” below.
        </Notice>
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <EngagementTimeline record={record} base={base} registryHref={`${base}/registry`} />
        </div>
        <aside>
          <Insights user={user} record={record} className="lg:sticky lg:top-4" />
        </aside>
      </div>
    </>
  );
}

export const metadata = { title: "My volunteering" };
