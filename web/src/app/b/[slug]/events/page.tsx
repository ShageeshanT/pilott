import { redirect } from "next/navigation";
import { Images, Lock, SearchX, Users } from "lucide-react";
import { listBranchChapters } from "@/data/chapters";
import { listEvents, openPlaces, type EventListRow, type EventView } from "@/data/events";
import { getVolunteerRecord } from "@/data/volunteering";
import { ApproveEventButton } from "@/components/features/approve-event-button";
import { JoinFacts } from "@/components/features/events/event-facts";
import { ListFilters } from "@/components/features/list-filters";
import { QuickEventDialog } from "@/components/features/quick-event-dialog";
import { ReportEventDialog } from "@/components/features/report-event-dialog";
import { ProjectTile } from "@/components/features/volunteer/project-tile";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { Pager } from "@/components/ui/pager";
import { LinkTabs } from "@/components/ui/tabs";
import { getBranchContext } from "@/lib/branch-context";
import { EVENT_STATUS_COLORS, EVENT_STATUS_LABELS } from "@/lib/constants";
import { eventTiming } from "@/lib/event-places";
import { canApproveEvent, canManageEvent } from "@/lib/permissions";
import { chapterShort, fullName, pluralize } from "@/lib/utils";

/** ?status= in the link. Upcoming is the page itself, so it has no value of its own. */
const VIEWS: Record<string, EventView> = { past: "past", proposed: "proposed" };
/** Links from before there were three tabs. */
const OLD_LINKS: Record<string, string> = { completed: "past", reported: "past", cancelled: "past" };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

const grid = "grid gap-3 md:grid-cols-2 xl:grid-cols-3";

export default async function EventsPage({ params, searchParams }: PageProps<"/b/[slug]/events">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const { branch, base, user } = ctx;
  const status = one(sp.status);
  if (sp.status !== undefined && !Object.hasOwn(VIEWS, status)) redirect(Object.hasOwn(OLD_LINKS, status) ? `${base}/events?status=${OLD_LINKS[status]}` : `${base}/events`);
  const view: EventView = status ? VIEWS[status] : "upcoming";

  const q = one(sp.q).trim().slice(0, 80);
  const chapters = await listBranchChapters(branch.id);
  const chapter = one(sp.chapter) === "none" || chapters.some((c) => c.chapter.id === sp.chapter) ? one(sp.chapter) : "";
  const pageNo = /^\d{1,4}$/.test(one(sp.page)) ? Number(sp.page) : 0;
  const [{ rows, total, counts, page, pages }, places, record] = await Promise.all([
    listEvents(branch.id, { view, chapter, q, page: pageNo }),
    openPlaces(branch.id),
    user.isOwner ? null : getVolunteerRecord(user.id, branch.id),
  ]);
  // The viewer's own part in each event, for the badge on its tile.
  const myRole = new Map([...(record?.active ?? []), ...(record?.past ?? [])].map((e) => [e.event.id, e.role]));

  const link = (patch: { status?: string; page?: number }) => {
    const qs = new URLSearchParams();
    if (patch.status) qs.set("status", patch.status);
    if (q) qs.set("q", q);
    if (chapter) qs.set("chapter", chapter);
    if (patch.page) qs.set("page", String(patch.page));
    return `${base}/events${qs.size ? `?${qs}` : ""}`;
  };

  const tile = ({ event, lead, chapterNames, chapterIds, ocSize }: EventListRow) => {
    const scope = { ...event, chapterIds };
    const href = `${base}/events/${event.id}`;
    const mine = myRole.get(event.id);
    const past = view === "past";
    const approve = event.status === "proposed" && canApproveEvent(user, scope);
    const report = event.status === "completed" && canManageEvent(user, scope);
    const close = event.status === "reported" && !event.closedAt && canApproveEvent(user, scope);
    return (
      <ProjectTile
        key={event.id}
        event={event}
        chapterNames={chapterNames}
        href={href}
        tone={past ? "idle" : event.status === "proposed" ? "warm" : "hot"}
        badge={
          <>
            {mine ? (
              <Badge color="mint" size="xs" className="min-w-0" title={`You: ${mine}`}>
                You: {mine}
              </Badge>
            ) : null}
            {event.closedAt ? (
              <Badge color="zinc" size="xs" className="shrink-0">
                <Lock /> Closed
              </Badge>
            ) : (
              <Badge color={EVENT_STATUS_COLORS[event.status]} size="xs" className="shrink-0">
                {EVENT_STATUS_LABELS[event.status]}
              </Badge>
            )}
          </>
        }
        facts={
          event.status === "cancelled" ? null : past ? (
            <p className="flex items-center gap-1.5 text-[12.5px] tabular-nums text-ink-secondary">
              <Users className="size-3.5 shrink-0 text-ink-muted" />
              {[event.attendeeCount != null ? `${event.attendeeCount + (event.guestCount ?? 0)} came` : null, ocSize ? `${pluralize(ocSize, "person", "people")} ran it` : "Nobody added yet", event.closedAt ? null : "not closed yet"].filter(Boolean).join(" · ")}
            </p>
          ) : (
            <JoinFacts places={places.get(event.id) ?? []} people={ocSize} estimatedHours={event.estimatedHours} joinBy={event.joinBy} />
          )
        }
        footer={
          <>
            <span className="mr-auto inline-flex min-w-0 items-center gap-1.5 text-[12.5px] text-ink-secondary">
              {lead ? (
                <>
                  <Avatar user={lead} size="xs" />
                  <span className="truncate">
                    {fullName(lead)}
                    <span className="text-ink-muted">, Chair</span>
                  </span>
                </>
              ) : event.chairNames.length ? (
                <span className="truncate">
                  {event.chairNames.join(", ")}
                  <span className="text-ink-muted">, {event.chairNames.length > 1 ? "Chairs" : "Chair"}</span>
                </span>
              ) : (
                <span className="text-ink-muted">No chair yet</span>
              )}
            </span>
            {past && event.albumUrl ? (
              <ButtonLink href={event.albumUrl} target="_blank" rel="noopener noreferrer" prefetch={false} variant="ghost" size="xs">
                <Images /> Photos
              </ButtonLink>
            ) : null}
            {approve ? <ApproveEventButton eventId={event.id} /> : null}
            {report ? <ReportEventDialog event={event} size="xs" /> : null}
            {close ? (
              <ButtonLink href={`${href}#closeout`} variant="secondary" size="xs">
                Close it
              </ButtonLink>
            ) : null}
          </>
        }
      />
    );
  };

  // Only the headings that say something: an ordinary list of coming events has none.
  const passed = view === "upcoming" ? rows.filter((r) => eventTiming(r.event) === "passed") : [];
  const now = view === "upcoming" ? rows.filter((r) => eventTiming(r.event) === "now") : [];
  const rest = rows.filter((r) => !passed.includes(r) && !now.includes(r));
  const filtered = !!(q || chapter);
  const propose = <QuickEventDialog branchId={branch.id} branchSlug={branch.slug} chapters={ctx.myChapters} appearance="empty" />;

  return (
    <>
      <PageHeader title="Events" />
      <LinkTabs
        items={[
          { href: link({}), label: "Upcoming", param: ["status", null], count: counts.upcoming },
          { href: link({ status: "past" }), label: "Past", param: ["status", "past"], count: counts.past },
          { href: link({ status: "proposed" }), label: "Proposals", param: ["status", "proposed"], count: counts.proposed },
        ]}
      />
      <ListFilters
        q={q}
        placeholder="Search by title or venue"
        selects={
          chapters.length
            ? [
                {
                  name: "chapter",
                  label: "Chapter",
                  value: chapter,
                  options: [{ value: "", label: "All chapters" }, ...chapters.map((c) => ({ value: c.chapter.id, label: chapterShort(c.chapter.name) })), { value: "none", label: "Whole branch" }],
                },
              ]
            : []
        }
      />

      {rows.length ? (
        <div className="space-y-6">
          {now.length ? (
            <Group title="Happening now">
              <div className={grid}>{now.map(tile)}</div>
            </Group>
          ) : null}
          {rest.length ? (
            now.length || passed.length ? (
              <Group title="Coming up">
                <div className={grid}>{rest.map(tile)}</div>
              </Group>
            ) : (
              <div className={grid}>{rest.map(tile)}</div>
            )
          ) : null}
          {passed.length ? (
            <Group title="The date has passed" hint={ctx.isManager ? "Open each one and mark it completed, or give it a new date." : "Waiting for the organisers to mark them completed."}>
              <div className={grid}>{passed.map(tile)}</div>
            </Group>
          ) : null}
          {pages > 1 ? (
            <Card>
              <Pager total={total} page={page} pages={pages} unit="event" prev={page > 0 ? link({ status, page: page - 1 }) : null} next={page < pages - 1 ? link({ status, page: page + 1 }) : null} />
            </Card>
          ) : null}
        </div>
      ) : (
        <Card>
          {filtered ? (
            <EmptyState icon={<SearchX />} title="Nothing matches" description="Try another word or chapter. The numbers on the tabs show where there are matches." />
          ) : view === "past" ? (
            <EmptyState art="calendar" title="No past events yet" description="Events move here once they are over, with their photos and how many people came." />
          ) : view === "proposed" ? (
            <EmptyState art="plane" title="No proposals waiting" description="Anyone in the branch can propose an event. The ExCom approves it here." action={ctx.canCreateEvent ? propose : undefined} />
          ) : (
            <EmptyState
              art="calendar"
              title="Nothing coming up"
              description={ctx.canCreateEvent ? "Propose the next event. The ExCom approves it, and then it shows up here." : ctx.canPropose ? "This branch needs an active Pilott subscription before new events can be proposed." : "Events show up here once they are approved."}
              action={ctx.canCreateEvent ? propose : undefined}
            />
          )}
        </Card>
      )}
    </>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="kicker">{title}</h2>
      {hint ? <p className="mt-0.5 text-[12.5px] text-ink-muted">{hint}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export const metadata = { title: "Events" };
