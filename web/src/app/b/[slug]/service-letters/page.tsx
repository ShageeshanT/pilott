import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, FileText } from "lucide-react";
import { listServiceLetters } from "@/data/volunteering";
import { LetterStatusDialog, MarkLetterReady } from "@/components/features/volunteer/letter-forms";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getBranchContext } from "@/lib/branch-context";
import { SERVICE_LETTER_STATUS_COLORS, SERVICE_LETTER_STATUS_LABELS, type ChipColor } from "@/lib/constants";
import { queueState, type QueueState } from "@/lib/service-letter";
import { formatDate, formatDay, fullName, pluralize } from "@/lib/utils";

const QUEUE: Record<QueueState, { label: string; color: ChipColor } | null> = {
  overdue: { label: "Overdue", color: "rose" },
  due_soon: { label: "Due soon", color: "amber" },
  on_track: null,
  closed: null,
};

/** The SB ExCom's queue of service-letter requests. */
export default async function ServiceLettersPage({ params }: PageProps<"/b/[slug]/service-letters">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  if (!ctx.isAdmin) notFound();
  const rows = await listServiceLetters(ctx.branch.id);
  const open = rows.filter((r) => r.request.status === "pending" || r.request.status === "in_progress").length;

  return (
    <>
      <PageHeader title="Appreciation letters" description={rows.length ? `${pluralize(open, "request")} open · ${rows.length} in total` : "When a volunteer asks for a letter for an event, it lands here."} />
      <Card className="divide-y divide-line">
        {rows.length ? (
          rows.map(({ request, user, eventTitle }) => {
            const queue = QUEUE[queueState(request.status, request.estimatedDelivery)];
            const openRequest = request.status === "pending" || request.status === "in_progress";
            const title = eventTitle ?? (request.eventIds.length ? pluralize(request.eventIds.length, "event") : "Letter");
            return (
              <div key={request.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center">
                <Avatar user={user} size="sm" />
                <div className="min-w-0 flex-1">
                  <Link href={`/u/${user.handle ?? user.id}`} className="block truncate text-sm font-semibold hover:text-primary-text">
                    {fullName(user)}
                  </Link>
                  <p className="truncate text-[13px] text-ink-secondary">{title}</p>
                  <p className="mt-0.5 text-[12px] text-ink-muted">
                    Asked {formatDate(request.createdAt, "d MMM")} · needed {formatDay(request.neededBy, "d MMM")}
                    {request.note ? ` · ${request.note}` : ""}
                  </p>
                  {request.status === "rejected" && request.adminNote ? <p className="mt-1 text-[12.5px] text-danger-dark">{request.adminNote}</p> : null}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge color={SERVICE_LETTER_STATUS_COLORS[request.status]} size="xs" dot>
                    {SERVICE_LETTER_STATUS_LABELS[request.status]}
                  </Badge>
                  {queue ? (
                    <Badge color={queue.color} size="xs">
                      {queue.label}
                    </Badge>
                  ) : null}
                  <a href={`/api/service-letter/${request.id}`} className={buttonVariants({ variant: "ghost", size: "icon-xs" })} aria-label="Download the letter (PDF)" title="Download the letter (PDF)">
                    <Download />
                  </a>
                  {openRequest ? <MarkLetterReady requestId={request.id} /> : null}
                  <LetterStatusDialog requestId={request.id} name={fullName(user)} status={request.status} adminNote={request.adminNote} />
                </div>
              </div>
            );
          })
        ) : (
          <EmptyState icon={<FileText />} title="No requests yet" description="A volunteer asks from their history, once for each event they worked." />
        )}
      </Card>
    </>
  );
}

export const metadata = { title: "Appreciation letters" };
