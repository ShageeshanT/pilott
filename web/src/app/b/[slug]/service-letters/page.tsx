import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, FileText } from "lucide-react";
import { listLetterMessagesForRequests, listServiceLetters } from "@/data/volunteering";
import { ExcomLetterReview, LetterStatusDialog } from "@/components/features/volunteer/letter-forms";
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
  const threadRows = await listLetterMessagesForRequests(rows.map((r) => r.request.id));
  const byRequest = new Map<string, typeof threadRows>();
  for (const r of threadRows) {
    const list = byRequest.get(r.message.requestId) ?? [];
    list.push(r);
    byRequest.set(r.message.requestId, list);
  }
  const open = rows.filter((r) => r.request.appealOpen || r.request.status === "pending" || r.request.status === "in_progress").length;

  return (
    <>
      <PageHeader title="Service letters" description={rows.length ? `${pluralize(open, "request")} open · ${rows.length} in total` : "Requests from volunteers land here."} />
      {rows.length ? (
        <>
          <div className="space-y-3 md:hidden">
            {rows.map(({ request, user }) => {
              const queue = QUEUE[queueState(request.status, request.estimatedDelivery)];
              const messages = (byRequest.get(request.id) ?? []).map((r) => ({
                id: r.message.id,
                kind: r.message.kind,
                body: r.message.body,
                createdAt: r.message.createdAt,
                author: r.author,
              }));
              return (
                <Card key={request.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <Link href={`/u/${user.handle ?? user.id}`} className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-semibold">
                        <Avatar user={user} size="xs" />
                        <span className="truncate">{fullName(user)}</span>
                      </span>
                    </Link>
                    <a href={`/api/service-letter/${request.id}`} className={buttonVariants({ variant: "ghost", size: "icon-xs" })} aria-label="Download the letter (PDF)">
                      <Download />
                    </a>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge color={SERVICE_LETTER_STATUS_COLORS[request.status]} size="xs" dot>
                      {SERVICE_LETTER_STATUS_LABELS[request.status]}
                    </Badge>
                    {queue ? (
                      <Badge color={queue.color} size="xs">
                        {queue.label}
                      </Badge>
                    ) : null}
                    {request.appealOpen ? (
                      <Badge color="orange" size="xs">
                        Appeal
                      </Badge>
                    ) : null}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12.5px] text-ink-secondary">
                    <div>
                      Requested {formatDate(request.createdAt, "d MMM")}
                    </div>
                    <div>Needed {formatDay(request.neededBy)}</div>
                    <div>Promised {formatDay(request.estimatedDelivery, "d MMM")}</div>
                    <div>{pluralize(request.eventIds.length, "event")}</div>
                  </dl>
                  {request.adminNote ?? request.note ? (
                    <p className="mt-2 line-clamp-3 text-[12.5px] text-ink-muted">{request.adminNote ?? request.note}</p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <ExcomLetterReview requestId={request.id} name={fullName(user)} appealOpen={request.appealOpen} messages={messages} />
                    <LetterStatusDialog requestId={request.id} name={fullName(user)} status={request.status} adminNote={request.adminNote} />
                  </div>
                </Card>
              );
            })}
          </div>
          <Card className="hidden md:block">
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
                const messages = (byRequest.get(request.id) ?? []).map((r) => ({
                  id: r.message.id,
                  kind: r.message.kind,
                  body: r.message.body,
                  createdAt: r.message.createdAt,
                  author: r.author,
                }));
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
                        {request.appealOpen ? (
                          <Badge color="orange" size="xs">
                            Appeal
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
                        <ExcomLetterReview requestId={request.id} name={fullName(user)} appealOpen={request.appealOpen} messages={messages} />
                        <LetterStatusDialog requestId={request.id} name={fullName(user)} status={request.status} adminNote={request.adminNote} />
                      </span>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
          </Card>
        </>
      ) : (
        <Card>
          <EmptyState icon={<FileText />} title="No requests yet" description="When a volunteer asks for a service letter it shows up here, with the date they need it by." />
        </Card>
      )}
    </>
  );
}

export const metadata = { title: "Service letters" };
