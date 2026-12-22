import Link from "next/link";
import { CalendarCheck2, Check, X } from "lucide-react";
import { respondToInvite, reviewJoinRequest, withdrawFromEvent } from "@/actions/volunteering";
import { openPlaces } from "@/data/events";
import { activeEventsByPerson } from "@/data/stats";
import { getJoinRequests, getRegistry } from "@/data/volunteering";
import { FillBar, JoinFacts } from "@/components/features/events/event-facts";
import { AcceptRequestButton, AskToVolunteerDialog } from "@/components/features/volunteer/event-dialogs";
import { ProjectTile } from "@/components/features/volunteer/project-tile";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Notice } from "@/components/ui/notice";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getBranchContext } from "@/lib/branch-context";
import { atLimit, eventTiming, limitLabel, whyNotJoin } from "@/lib/event-places";
import { formatRelative, fullName } from "@/lib/utils";

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3">
        <h2 className="kicker">{title}</h2>
        {hint ? <p className="mt-0.5 text-[12.5px] text-ink-muted">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

const grid = "grid gap-3 md:grid-cols-2 xl:grid-cols-3";

/** Events that are approved and still ahead, and where this person stands with each. */
export default async function RegistryPage({ params }: PageProps<"/b/[slug]/registry">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  const { branch, user, base } = ctx;
  const [registry, joinRequests, places, activeNow] = await Promise.all([
    getRegistry(branch.id, user.id),
    getJoinRequests(branch.id, user),
    openPlaces(branch.id),
    user.isOwner ? null : activeEventsByPerson(branch.id, user.id),
  ]);
  const { invites, registered, requests } = registry;
  const limit = { count: activeNow?.get(user.id)?.size ?? 0, max: branch.maxActiveEvents };
  const full = atLimit(limit);
  const placesFor = (id: string) => places.get(id) ?? [];
  const eventHref = (id: string) => `${base}/events/${id}`;

  // What they can join comes first; the rest stays in sight with the reason they can't. An event
  // whose date has passed is only waiting to be marked completed, so it is no use to a volunteer.
  const available = registry.available
    .filter((a) => eventTiming(a.event) !== "passed")
    .map((a) => ({ ...a, blocked: whyNotJoin(a.event, placesFor(a.event.id), limit) }))
    .sort((a, b) => Number(!!a.blocked) - Number(!!b.blocked));

  return (
    <>
      <PageHeader
        title="Join an event"
        description={user.isOwner ? "Approved events that are still ahead, and who asked to join them." : "Find an event to help with. Ask to join, and the people running it answer."}
        actions={
          !user.isOwner && limit.max > 0 ? (
            <div className="flex items-center gap-2.5 text-[13px] font-medium text-ink-secondary" title={`You can be on ${limit.max} at one time`}>
              <FillBar value={limit.count} max={limit.max} />
              You&apos;re on {limitLabel(limit)}
            </div>
          ) : null
        }
      />

      <div className="space-y-7">
        {full && (invites.length || available.length) ? (
          <Notice icon={<CalendarCheck2 />} title="You're on as many events as you can be right now">
            Finish one first, or ask the organisers of an event to add you themselves.
          </Notice>
        ) : null}

        {joinRequests.length ? (
          <Group title="Waiting for your answer" hint="Volunteers who asked to join an event you run.">
            <Card className="divide-y divide-line">
              {joinRequests.map(({ seat, person, event }) => (
                <div key={seat.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                  <Avatar user={person} size="sm" />
                  <div className="min-w-0 flex-1 basis-44">
                    <p className="break-words text-[13.5px]">
                      <Link href={`/u/${person.handle ?? person.id}`} className="font-semibold hover:text-primary-text touch:inline-flex touch:min-h-10 touch:items-center">
                        {fullName(person)}
                      </Link>
                      <span className="text-ink-muted"> wants to join </span>
                      <Link href={`${eventHref(event.id)}#volunteers`} className="font-semibold hover:text-primary-text touch:inline-flex touch:min-h-10 touch:items-center">
                        {event.title}
                      </Link>
                    </p>
                    <p className="break-words text-[12.5px] text-ink-muted">
                      As {seat.role} · {seat.note ? `“${seat.note}” · ` : ""}
                      {formatRelative(seat.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <AcceptRequestButton seatId={seat.id} name={person.firstName} askedFor={seat.role} places={placesFor(event.id)} />
                    <ConfirmButton action={reviewJoinRequest} payload={{ seatId: seat.id, answer: "decline" }} size="sm" variant="ghost" confirm={`Decline ${person.firstName}'s request?`}>
                      Decline
                    </ConfirmButton>
                  </div>
                </div>
              ))}
            </Card>
          </Group>
        ) : null}

        {invites.length ? (
          <Group title="My invitations" hint="The organisers picked you for these.">
            <div className={grid}>
              {invites.map(({ seat, event, chapterNames }) => (
                <ProjectTile
                  key={event.id}
                  event={event}
                  chapterNames={chapterNames}
                  href={eventHref(event.id)}
                  badge={
                    <Badge color="amber" size="xs" className="min-w-0">
                      {seat.role}
                    </Badge>
                  }
                  footer={
                    <>
                      <ConfirmButton action={respondToInvite} payload={{ eventId: event.id, answer: "accept" }} size="sm" disabled={full} title={full ? "You're on as many events as you can be right now" : undefined}>
                        <Check /> Accept
                      </ConfirmButton>
                      <ConfirmButton action={respondToInvite} payload={{ eventId: event.id, answer: "decline" }} size="sm" variant="ghost" confirm="Decline this invitation?">
                        <X /> Decline
                      </ConfirmButton>
                    </>
                  }
                />
              ))}
            </div>
          </Group>
        ) : null}

        {registered.length ? (
          <Group title="Events I'm on">
            <div className={grid}>
              {registered.map((e) => (
                <ProjectTile
                  key={e.event.id}
                  event={e.event}
                  chapterNames={e.chapterNames}
                  href={eventHref(e.event.id)}
                  tone={e.event.status === "proposed" ? "warm" : "hot"}
                  badge={
                    <Badge color="mint" size="xs" className="min-w-0">
                      {e.role}
                    </Badge>
                  }
                  // A proposal does not count towards the limit yet, so say why it is different.
                  facts={e.event.status === "proposed" ? <p className="text-[12.5px] text-ink-secondary">Waiting for the ExCom to approve it</p> : null}
                />
              ))}
            </div>
          </Group>
        ) : null}

        {requests.length ? (
          <Group title="My requests" hint="Waiting for the organisers to answer.">
            <div className={grid}>
              {requests.map(({ seat, event, chapterNames }) => (
                <ProjectTile
                  key={event.id}
                  event={event}
                  chapterNames={chapterNames}
                  href={eventHref(event.id)}
                  badge={
                    <Badge color="sky" size="xs" className="min-w-0">
                      {seat.role}
                    </Badge>
                  }
                  footer={
                    <ConfirmButton action={withdrawFromEvent} payload={{ eventId: event.id }} size="sm" variant="ghost" confirm="Take back your request?">
                      Take back request
                    </ConfirmButton>
                  }
                />
              ))}
            </div>
          </Group>
        ) : null}

        <Group title="Looking for volunteers">
          {available.length ? (
            <div className={grid}>
              {available.map(({ event, chapterNames, ocSize, blocked }) => (
                <ProjectTile
                  key={event.id}
                  event={event}
                  chapterNames={chapterNames}
                  href={eventHref(event.id)}
                  tone={blocked ? "idle" : "hot"}
                  facts={<JoinFacts places={placesFor(event.id)} people={ocSize} estimatedHours={event.estimatedHours} joinBy={event.joinBy} />}
                  footer={
                    user.isOwner ? null : blocked ? (
                      <p className="text-[12.5px] text-ink-secondary">
                        <span className="font-semibold">{blocked.title}.</span> {full ? null : blocked.text}
                      </p>
                    ) : (
                      <AskToVolunteerDialog eventId={event.id} eventTitle={event.title} places={placesFor(event.id)} />
                    )
                  }
                />
              ))}
            </div>
          ) : (
            <Card>
              <EmptyState
                art="calendar"
                title={registered.length || requests.length || invites.length ? "Nothing else is open right now" : "No open events right now"}
                description="New events show up here once the ExCom approves them."
                action={
                  <ButtonLink href={`${base}/events`} variant="outline">
                    See all events
                  </ButtonLink>
                }
              />
            </Card>
          )}
        </Group>
      </div>
    </>
  );
}

export const metadata = { title: "Join an event" };
