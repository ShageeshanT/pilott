import { hoursToVerify } from "@/data/hours";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { HoursQueue } from "@/components/features/hours/hours-queue";
import { getBranchContext } from "@/lib/branch-context";

export default async function HoursPage({ params }: PageProps<"/b/[slug]/hours">) {
  const { slug } = await params;
  const { branch, user, base, isManager } = await getBranchContext(slug);
  const rows = await hoursToVerify(branch.id, user);
  const runsEvents = isManager || user.roles.some((r) => r.branchId === branch.id && r.scopeType === "event" && r.role === "excom");

  return (
    <>
      <PageHeader title="Hours to verify" description={rows.length ? "Read what people wrote, then verify. Open Review to correct the hours or add a comment." : undefined} />
      {rows.length ? (
        <HoursQueue branchId={branch.id} base={base} rows={rows} />
      ) : (
        <Card>
          <EmptyState
            art="clock"
            title={runsEvents ? "Nothing to verify" : "This page is for people who run events"}
            description={runsEvents ? "When someone adds their hours after one of your events, they wait here for you." : "Once you are on an event's committee, the hours its volunteers write down wait here for you to check."}
            action={
              <ButtonLink href={runsEvents ? `${base}/events` : `${base}/volunteer`} variant="outline" size="sm">
                {runsEvents ? "See events" : "Go to my volunteering"}
              </ButtonLink>
            }
          />
        </Card>
      )}
    </>
  );
}

export const metadata = { title: "Hours to verify" };
