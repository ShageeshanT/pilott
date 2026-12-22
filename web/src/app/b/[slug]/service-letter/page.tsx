import { FileText } from "lucide-react";
import { getVolunteerRecord, letterCovering, listMyLetters } from "@/data/volunteering";
import { CancelLetterButton, LetterLink } from "@/components/features/volunteer/letter-forms";
import { PrintedNameNotice } from "@/components/features/volunteer/printed-name-notice";
import { LetterRequestDialog } from "@/components/features/volunteer/letter-request";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getBranchContext } from "@/lib/branch-context";
import { SERVICE_LETTER_STATUS_COLORS, SERVICE_LETTER_STATUS_LABELS } from "@/lib/constants";
import { printedName } from "@/lib/pdf-text";
import { formatDate, pluralize } from "@/lib/utils";

/** The letters this person asked for, and the way to ask for one that covers several events. */
export default async function ServiceLetterPage({ params }: PageProps<"/b/[slug]/service-letter">) {
  const { slug } = await params;
  const { branch, user, base } = await getBranchContext(slug);

  if (user.isOwner) {
    return (
      <div className="max-w-3xl">
        <PageHeader title="My letters" />
        <Card>
          <EmptyState icon={<FileText />} title="Nothing to ask for here" description="Volunteers ask for their letters on this page. The requests wait for you under Letters." action={<ButtonLink href={`${base}/service-letters`}>Open Letters</ButtonLink>} />
        </Card>
      </div>
    );
  }

  const [letters, record, name] = await Promise.all([listMyLetters(branch.id, user.id), getVolunteerRecord(user.id, branch.id), printedName(user)]);
  const live = letters.filter((l) => l.status !== "rejected");
  const waiting = letters.find((l) => l.eventId == null && (l.status === "pending" || l.status === "in_progress"));
  const options = record.past.map((e) => ({
    id: e.event.id,
    title: e.event.title,
    when: e.event.startsAt ? formatDate(e.event.startsAt) : "No date",
    hours: e.feedback?.status === "verified" ? e.feedback.hours : null,
    covered: !!letterCovering(live, e.event.id),
  }));

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="My letters"
        description="An appreciation letter from the Student Branch for the events you worked on."
        actions={options.length && !waiting ? <LetterRequestDialog branchId={branch.id} events={options} /> : null}
      />

      {options.length ? <PrintedNameNotice className="mb-4" name={name} what="Your letters" /> : null}

      {letters.length ? (
        <Card className="divide-y divide-line">
          {letters.map((letter) => {
            const ready = letter.status === "ready" || letter.status === "delivered";
            const title = letter.eventTitle ?? (letter.events.length ? `One letter for ${pluralize(letter.events.length, "event")}` : "Letter");
            return (
              <article key={letter.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <h2 className="line-clamp-2 min-w-0 break-words text-[15px] font-semibold">{title}</h2>
                    <Badge color={SERVICE_LETTER_STATUS_COLORS[letter.status]} size="xs" dot>
                      {SERVICE_LETTER_STATUS_LABELS[letter.status]}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">{[letter.purpose, `asked ${formatDate(letter.createdAt)}`].filter(Boolean).join(" · ")}</p>
                  {letter.events.length > 1 ? <p className="mt-1.5 break-words text-[13px] text-ink-secondary">{letter.events.map((e) => e.title).join(" · ")}</p> : null}
                  {letter.note ? <p className="mt-1 line-clamp-3 break-words text-[13px] text-ink-secondary">Your note: {letter.note}</p> : null}
                  {letter.status === "rejected" && letter.adminNote ? <p className="mt-1 break-words text-[13px] text-danger-dark">Declined: {letter.adminNote}</p> : null}
                </div>
                {ready ? (
                  <LetterLink letterId={letter.id} about={title}>
                    Open PDF
                  </LetterLink>
                ) : letter.status === "pending" ? (
                  <div className="flex">
                    <CancelLetterButton requestId={letter.id} />
                  </div>
                ) : null}
              </article>
            );
          })}
        </Card>
      ) : (
        <Card>
          <EmptyState
            art="letter"
            title="No letters yet"
            description={options.length ? "Ask for one that covers the events you want, for a job, a scholarship or your own file." : "You can ask for a letter once an event you worked on is finished."}
            action={
              options.length ? undefined : (
                <ButtonLink href={`${base}/registry`} variant="secondary">
                  See open events
                </ButtonLink>
              )
            }
          />
        </Card>
      )}

      {waiting ? (
        <p className="mt-4 text-[13px] text-ink-secondary">
          Your letter for {pluralize(waiting.events.length, "event")} is on its way. You can ask for the next one once it is ready.
        </p>
      ) : null}
    </div>
  );
}

export const metadata = { title: "My letters" };
