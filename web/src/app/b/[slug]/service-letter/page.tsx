import { Download, FileText } from "lucide-react";
import { getVolunteerRecord, listMyLetters } from "@/data/volunteering";
import { Badge } from "@/components/ui/badge";
import { buttonVariants, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getBranchContext } from "@/lib/branch-context";
import { SERVICE_LETTER_STATUS_COLORS, SERVICE_LETTER_STATUS_LABELS } from "@/lib/constants";
import { formatDate, pluralize } from "@/lib/utils";

/** The letters this person has asked for, one per event. New requests start from History. */
export default async function ServiceLetterPage({ params }: PageProps<"/b/[slug]/service-letter">) {
  const { slug } = await params;
  const { branch, user, base } = await getBranchContext(slug);
  const [letters, record] = await Promise.all([listMyLetters(branch.id, user.id), getVolunteerRecord(user.id, branch.id)]);
  const covered = new Set(letters.filter((l) => l.status !== "rejected").flatMap((l) => (l.eventId ? [l.eventId] : l.eventIds)));
  const waiting = record.past.filter((e) => !covered.has(e.event.id)).length;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Appreciation letters" description={`One letter from the ${branch.name} for each event you worked. Ask for one from your history once the event is over.`} />

      {letters.length ? (
        <Card className="divide-y divide-line">
          {letters.map((letter) => {
            const ready = letter.status === "ready" || letter.status === "delivered";
            const title = letter.eventTitle ?? (letter.eventIds.length ? pluralize(letter.eventIds.length, "event") : "Letter");
            return (
              <div key={letter.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold">{title}</p>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">Asked {formatDate(letter.createdAt)}</p>
                  {letter.note ? <p className="mt-1 line-clamp-2 text-[13px] text-ink-secondary">{letter.note}</p> : null}
                  {letter.status === "rejected" && letter.adminNote ? <p className="mt-1 text-[12.5px] text-danger-dark">Declined: {letter.adminNote}</p> : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge color={SERVICE_LETTER_STATUS_COLORS[letter.status]} dot>
                    {SERVICE_LETTER_STATUS_LABELS[letter.status]}
                  </Badge>
                  {ready ? (
                    <a href={`/api/service-letter/${letter.id}`} className={buttonVariants({ size: "sm", variant: "secondary" })}>
                      <Download /> Download
                    </a>
                  ) : null}
                </div>
              </div>
            );
          })}
        </Card>
      ) : (
        <Card>
          <EmptyState
            icon={<FileText />}
            title="No letters yet"
            description="When an event you worked on is completed, open your history and request a letter for that event."
            action={
              <ButtonLink href={`${base}/volunteer`} variant="secondary" size="sm">
                Open your history
              </ButtonLink>
            }
          />
        </Card>
      )}

      {waiting ? (
        <p className="mt-4 text-[13px] text-ink-secondary">
          {pluralize(waiting, "finished event")} still without a letter.{" "}
          <a href={`${base}/volunteer`} className="font-medium text-primary-text hover:underline">
            Request one from your history.
          </a>
        </p>
      ) : null}
    </div>
  );
}

export const metadata = { title: "Appreciation letters" };
