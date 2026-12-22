import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, Hourglass } from "lucide-react";
import { getEvent } from "@/data/events";
import { findSeat, getMyFeedback } from "@/data/volunteering";
import { FeedbackForm } from "@/components/features/volunteer/feedback-form";
import { Card, CardContent } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { getBranchContext } from "@/lib/branch-context";
import { DONE_EVENT_STATUSES } from "@/lib/constants";
import { chapterShort } from "@/lib/utils";

/** The post-event feedback for one event: what the volunteer did, the skills and the hours. */
export default async function FeedbackPage({ params }: PageProps<"/b/[slug]/volunteer/feedback/[eventId]">) {
  const { slug, eventId } = await params;
  const { branch, user, base } = await getBranchContext(slug);
  const data = await getEvent(branch.id, eventId);
  if (!data) notFound();
  const [seat, feedback] = await Promise.all([findSeat(eventId, user.id), getMyFeedback(eventId, user.id)]);
  if (!seat) notFound();
  const { event, chapters } = data;
  const done = DONE_EVENT_STATUSES.includes(event.status);

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow={
          <Link href={`${base}/volunteer`} className="inline-flex min-h-7 items-center hover:underline touch:min-h-10">
            My volunteering
          </Link>
        }
        title="Volunteer feedback"
        description={`${event.title} · ${chapters.length ? chapters.map((c) => chapterShort(c.name)).join(" × ") : "Student Branch event"} · ${seat.role}`}
      />
      {!done ? (
        <Notice icon={<Hourglass />} title="Not open yet">
          You can fill this in once the event is marked completed.
        </Notice>
      ) : feedback?.status === "verified" ? (
        <Notice tone="success" icon={<BadgeCheck />} title="Feedback verified">
          The ExCom has verified your work on this event. It is on your record with {feedback.hours} {feedback.hours === 1 ? "hour" : "hours"}.
        </Notice>
      ) : event.closedAt ? (
        <Notice icon={<Hourglass />} title="This event is closed">
          It no longer takes feedback. If your hours are missing, ask the SB ExCom to open it again.
        </Notice>
      ) : (
        <Card>
          <CardContent className="py-5">
            <FeedbackForm eventId={event.id} backHref={`${base}/volunteer`} defaults={{ impactStatement: feedback?.impactStatement, skills: feedback?.skills, hours: feedback?.hours }} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export const metadata = { title: "Volunteer feedback" };
