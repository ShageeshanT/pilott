import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, FileText } from "lucide-react";
import { listServiceLetters } from "@/data/volunteering";
import { LetterStatusDialog } from "@/components/features/volunteer/letter-forms";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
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
      <PageHeader title="Service letters" description={rows.length ? `${pluralize(open, "request")} open · ${rows.length} in total` : "Requests from volunteers land here."} />
      <Card className="animate-fade-up">
        {rows.length ? (
          <Table>
            <THead>
              <tr>
                <TH>Volunteer</TH>
                <TH>Status</TH>
                <TH>Requested</TH>
                <TH>Needed by</TH>
                <TH>Promised</TH>
                <TH>Covers</TH>
                <TH>Note</TH>
                <TH className="text-right">Letter</TH>
              </tr>
            </THead>
            <TBody>
              {rows.map(({ request, user }) => {
                const queue = QUEUE[queueState(request.status, request.estimatedDelivery)];
                return (
                  <TR key={request.id}>
                    <TD>
                      <Link href={`/u/${user.handle ?? user.id}`} className="inline-flex items-center gap-2 font-semibold hover:text-primary-text">
                        <Avatar user={user} size="xs" /> {fullName(user)}
                      </Link>
                    </TD>
                    <TD>
                      <span className="inline-flex items-center gap-1.5">
                        <Badge color={SERVICE_LETTER_STATUS_COLORS[request.status]} size="xs" dot>
                          {SERVICE_LETTER_STATUS_LABELS[request.status]}
                        </Badge>
                        {queue ? (
                          <Badge color={queue.color} size="xs">
                            {queue.label}
                          </Badge>
                        ) : null}
                      </span>
                    </TD>
                    <TD className="text-ink-secondary">{formatDate(request.createdAt, "d MMM")}</TD>
                    <TD className="text-ink-secondary">{formatDay(request.neededBy)}</TD>
                    <TD className="text-ink-secondary">{formatDay(request.estimatedDelivery, "d MMM")}</TD>
                    <TD className="tabular-nums text-ink-secondary">{pluralize(request.eventIds.length, "event")}</TD>
                    <TD className="max-w-56 truncate text-ink-muted" title={[request.note, request.adminNote].filter(Boolean).join("\n\nExCom: ") || undefined}>
                      {request.adminNote ?? request.note ?? "—"}
                    </TD>
                    <TD>
                      <span className="flex items-center justify-end gap-1.5">
                        <a href={`/api/service-letter/${request.id}`} className={buttonVariants({ variant: "ghost", size: "icon-xs" })} aria-label="Download the letter (PDF)" title="Download the letter (PDF)">
                          <Download />
                        </a>
                        <LetterStatusDialog requestId={request.id} name={fullName(user)} status={request.status} adminNote={request.adminNote} />
                      </span>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={<FileText />} title="No requests yet" description="When a volunteer asks for a service letter it shows up here, with the date they need it by." />
        )}
      </Card>
    </>
  );
}

export const metadata = { title: "Service letters" };
