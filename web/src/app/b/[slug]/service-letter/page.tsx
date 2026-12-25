import { CalendarClock, Clock, Download, FileCheck2, FileText } from "lucide-react";
import { getServiceLetter, getVolunteerRecord, listLetterMessages } from "@/data/volunteering";
import { LetterThread, ServiceLetterForm, VolunteerLetterFollowUp } from "@/components/features/volunteer/letter-forms";
import { Badge } from "@/components/ui/badge";
import { buttonVariants, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getBranchContext } from "@/lib/branch-context";
import { SERVICE_LETTER_STATUS_COLORS, SERVICE_LETTER_STATUS_LABELS } from "@/lib/constants";
import { minNeededBy } from "@/lib/service-letter";
import { chapterShort, formatDate, formatDay, pluralize } from "@/lib/utils";

function Rule({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 text-[13px] text-ink-secondary">
      <span className="mt-0.5 shrink-0 text-primary-text [&_svg]:size-4">{icon}</span>
      {children}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5 text-[13.5px]">
      <dt className="shrink-0 text-ink-secondary">{label}</dt>
      <dd className="min-w-0 text-right font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

/** Ask the branch for an official letter covering the events you worked on, and follow it until it is ready. */
export default async function ServiceLetterPage({ params }: PageProps<"/b/[slug]/service-letter">) {
  const { slug } = await params;
  const { branch, user, base } = await getBranchContext(slug);
  const year = new Date().getFullYear();
  const [existing, record] = await Promise.all([getServiceLetter(branch.id, user.id, year), getVolunteerRecord(user.id, branch.id)]);
  const thread = existing ? await listLetterMessages(existing.id) : [];
  const messages = thread.map((r) => ({
    id: r.message.id,
    kind: r.message.kind,
    body: r.message.body,
    createdAt: r.message.createdAt,
    author: r.author,
  }));
  const experiences = record.past.map((e) => ({
    eventId: e.event.id,
    title: e.event.title,
    where: e.chapterNames.length ? e.chapterNames.map(chapterShort).join("×") : "Student Branch",
    role: e.role,
    verified: e.feedback?.status === "verified",
  }));
  const canDownload = existing?.status === "ready" || existing?.status === "delivered";

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Service letter" description={`An official letter from the ${branch.name} covering the events you worked on.`} />

      <Card>
        <CardContent className="grid gap-3 py-4 sm:grid-cols-3">
          <Rule icon={<CalendarClock />}>One request per calendar year</Rule>
          <Rule icon={<Clock />}>Ask at least a month ahead</Rule>
          <Rule icon={<FileCheck2 />}>Ready in about two weeks</Rule>
        </CardContent>
      </Card>

      {existing ? (
        <Card className="mt-4">
          <CardHeader
            title={`Your ${year} request`}
            actions={
              <Badge color={SERVICE_LETTER_STATUS_COLORS[existing.status]} dot>
                {SERVICE_LETTER_STATUS_LABELS[existing.status]}
              </Badge>
            }
          />
          <CardContent className="pb-5 pt-0">
            <dl className="divide-y divide-line">
              <Row label="Requested on">{formatDate(existing.createdAt)}</Row>
              <Row label="Needed by">{formatDay(existing.neededBy)}</Row>
              <Row label="Estimated delivery">{formatDay(existing.estimatedDelivery)}</Row>
              <Row label="Experiences covered">{pluralize(existing.eventIds.length, "event")}</Row>
            </dl>
            {existing.note ? <p className="mt-3 whitespace-pre-line rounded-xl bg-raised/70 p-3 text-[13px] text-ink-secondary">{existing.note}</p> : null}
            {existing.status === "rejected" && existing.adminNote ? (
              <Notice tone="danger" className="mt-3" title="Why it was rejected">
                {existing.adminNote}
              </Notice>
            ) : null}
            {canDownload ? (
              <a href={`/api/service-letter/${existing.id}`} className={buttonVariants({ className: "mt-4 w-full sm:w-auto" })}>
                <Download /> Download the letter (PDF)
              </a>
            ) : null}
            {existing.appealOpen ? (
              <Notice tone="warning" className="mt-4" title="Appeal with the ExCom">
                They have your note and will reply or re-issue the letter if it needs to change.
              </Notice>
            ) : null}
            <LetterThread items={messages} />
            <VolunteerLetterFollowUp requestId={existing.id} />
          </CardContent>
        </Card>
      ) : experiences.length ? (
        <Card className="mt-4">
          <CardContent className="py-5">
            <ServiceLetterForm branchId={branch.id} minDate={minNeededBy()} experiences={experiences} />
          </CardContent>
        </Card>
      ) : (
        <Card className="mt-4">
          <EmptyState
            icon={<FileText />}
            title="Nothing to put in a letter yet"
            description="A service letter covers events that are completed. Join one from the project registry; once it is over it can go on your letter."
            action={
              <ButtonLink href={`${base}/registry`} variant="secondary" size="sm">
                Open the project registry
              </ButtonLink>
            }
          />
        </Card>
      )}
    </div>
  );
}

export const metadata = { title: "Service letter" };
