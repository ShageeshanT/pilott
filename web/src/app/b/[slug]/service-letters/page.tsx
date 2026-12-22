import Link from "next/link";
import { notFound } from "next/navigation";
import { listServiceLetters } from "@/data/volunteering";
import type { ServiceLetterStatus } from "@/db/schema";
import { LetterLink, LetterStatusDialog, MarkLetterReady } from "@/components/features/volunteer/letter-forms";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { Pager } from "@/components/ui/pager";
import { LinkTabs } from "@/components/ui/tabs";
import { getBranchContext } from "@/lib/branch-context";
import { SERVICE_LETTER_STATUS_COLORS, SERVICE_LETTER_STATUS_LABELS, type ChipColor } from "@/lib/constants";
import { printedName } from "@/lib/pdf-text";
import { queueState, type QueueState } from "@/lib/service-letter";
import { formatDate, formatDay, fullName, pluralize } from "@/lib/utils";

const QUEUE: Record<QueueState, { label: string; color: ChipColor } | null> = {
  overdue: { label: "Overdue", color: "rose" },
  due_soon: { label: "Due soon", color: "amber" },
  on_track: null,
  closed: null,
};

const FILTERS: { key: string; label: string; statuses: ServiceLetterStatus[] | null; empty: string }[] = [
  { key: "todo", label: "To do", statuses: ["pending", "in_progress"], empty: "No letters waiting for you." },
  { key: "ready", label: "Ready", statuses: ["ready"], empty: "No letters are waiting to be handed over." },
  { key: "delivered", label: "Delivered", statuses: ["delivered"], empty: "No letters delivered yet." },
  { key: "declined", label: "Rejected", statuses: ["rejected"], empty: "No rejected requests." },
  { key: "all", label: "All", statuses: null, empty: "When a volunteer asks for a letter, it lands here." },
];

const PAGE = 20;

/** The SB ExCom's queue of letter requests: check what the PDF says, then mark it ready. */
export default async function ServiceLettersPage({ params, searchParams }: PageProps<"/b/[slug]/service-letters">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  if (!ctx.isAdmin) notFound();
  const all = await listServiceLetters(ctx.branch.id);

  const filter = FILTERS.find((f) => f.key === sp.status) ?? FILTERS[0];
  const matching = (f: (typeof FILTERS)[number]) => all.filter((r) => !f.statuses || f.statuses.includes(r.request.status));
  const found = matching(filter);
  const pages = Math.max(1, Math.ceil(found.length / PAGE));
  const page = Math.min(pages, Math.max(1, Number(typeof sp.page === "string" && /^\d{1,5}$/.test(sp.page) ? sp.page : 1))) - 1;
  const rows = await Promise.all(found.slice(page * PAGE, (page + 1) * PAGE).map(async (r) => ({ ...r, printed: await printedName(r.user) })));

  const href = (key: string, p = 0) => {
    const query = new URLSearchParams({ ...(key === FILTERS[0].key ? {} : { status: key }), ...(p ? { page: String(p + 1) } : {}) }).toString();
    return `${ctx.base}/service-letters${query ? `?${query}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Letters" description="Check the preview, then mark the letter ready. Your name goes under it." />
      <LinkTabs items={FILTERS.map((f) => ({ href: href(f.key), label: f.label, count: f.key === "todo" ? matching(f).length || undefined : undefined, param: ["status", f.key === FILTERS[0].key ? null : f.key] }))} />
      <Card>
        {rows.length ? (
          <div className="divide-y divide-line">
            {rows.map(({ request, user, events, printed }) => {
              const queue = QUEUE[queueState(request.status, request.estimatedDelivery)];
              const open = request.status === "pending" || request.status === "in_progress";
              const mine = user.id === ctx.user.id;
              const hours = events.reduce((sum, e) => sum + (e.hours ?? 0), 0);
              const hints = [
                printed.changed && request.status !== "rejected" ? `The letter will say ${printed.full}, because it can only print English letters.` : null,
                open && !events.length ? "The events on this request were deleted." : null,
                open && events.length && !hours ? "No hours are verified for this yet, so the letter leaves them out." : null,
                open && mine ? "This is your own request. Someone else on the SB ExCom has to sign it." : null,
              ].filter(Boolean);
              return (
                <article key={request.id} className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-start">
                  <div className="flex min-w-0 flex-1 gap-3">
                    <Avatar user={user} size="md" className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <Link href={`/u/${user.handle ?? user.id}`} className="inline-flex min-h-[24px] min-w-0 items-center text-[14.5px] font-semibold hover:text-primary-text touch:min-h-10">
                          <span className="line-clamp-2 break-words">{fullName(user)}</span>
                        </Link>
                        <Badge color={SERVICE_LETTER_STATUS_COLORS[request.status]} size="xs" dot>
                          {SERVICE_LETTER_STATUS_LABELS[request.status]}
                        </Badge>
                        {queue ? (
                          <Badge color={queue.color} size="xs">
                            {queue.label}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-[12.5px] text-ink-muted">
                        {[request.purpose ?? "No purpose given", `asked ${formatDate(request.createdAt, "d MMM")}`, open ? `due ${formatDay(request.neededBy, "d MMM")}` : null].filter(Boolean).join(" · ")}
                      </p>
                      {events.length ? (
                        <ul className="mt-2 space-y-0.5 text-[13px]">
                          {events.map((e) => (
                            <li key={e.id} className="flex max-w-xl gap-3">
                              <span className="min-w-0 flex-1 break-words text-ink-secondary">{e.title}</span>
                              <span className="shrink-0 tabular-nums text-ink-muted">{e.hours == null ? "Not verified" : `${e.hours} h`}</span>
                            </li>
                          ))}
                          {events.length > 1 ? (
                            <li className="flex max-w-xl gap-3 font-semibold">
                              <span className="flex-1">{pluralize(events.length, "event")}</span>
                              <span className="tabular-nums">{hours} h</span>
                            </li>
                          ) : null}
                        </ul>
                      ) : null}
                      {request.note ? <p className="mt-2 whitespace-pre-line break-words text-[13px] text-ink-secondary">Their note: {request.note}</p> : null}
                      {request.adminNote ? <p className="mt-1 break-words text-[13px] text-ink-secondary">{request.status === "rejected" ? "Reason given" : "ExCom note"}: {request.adminNote}</p> : null}
                      {hints.map((h) => (
                        <p key={h} className="mt-1 text-[12.5px] text-warning-dark">
                          {h}
                        </p>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 lg:shrink-0 lg:justify-end">
                    <LetterStatusDialog requestId={request.id} name={fullName(user)} status={request.status} adminNote={request.adminNote} />
                    {request.status === "rejected" ? null : (
                      <LetterLink letterId={request.id} about={fullName(user)} variant="outline">
                        {open ? "Preview" : "Open PDF"}
                      </LetterLink>
                    )}
                    {open && !mine ? <MarkLetterReady requestId={request.id} /> : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState art="letter" title={filter.key === "todo" && all.length ? "All caught up" : "Nothing here"} description={filter.empty} />
        )}
        {pages > 1 ? <Pager total={found.length} page={page} pages={pages} prev={page ? href(filter.key, page - 1) : null} next={page < pages - 1 ? href(filter.key, page + 1) : null} unit="letter" /> : null}
      </Card>
    </>
  );
}

export const metadata = { title: "Letters" };
