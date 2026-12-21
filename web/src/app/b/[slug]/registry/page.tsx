import Link from "next/link";
import { Check, FolderOpen, X } from "lucide-react";
import { respondToInvite, reviewJoinRequest, withdrawFromEvent } from "@/actions/volunteering";
import { getJoinRequests, getRegistry } from "@/data/volunteering";
import { ProjectTile } from "@/components/features/volunteer/project-tile";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getBranchContext } from "@/lib/branch-context";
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

const grid = "grid gap-3 sm:grid-cols-2 xl:grid-cols-3";

/** Events that are approved and still ahead, and where this person stands with each. */
export default async function RegistryPage({ params }: PageProps<"/b/[slug]/registry">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  const { branch, user, base } = ctx;
  const [registry, joinRequests] = await Promise.all([getRegistry(branch.id, user.id), getJoinRequests(branch.id, user)]);
  const { invites, registered, requests, available } = registry;
  const eventHref = (id: string) => `${base}/events/${id}#volunteers`;

  return (
    <>
      <PageHeader title="Open events" description="Events that are approved and still ahead. Ask to volunteer, or accept an invitation. The people running the event confirm it." />

      <div className="space-y-7">
        {joinRequests.length ? (
          <Group title="Waiting on you" hint="Volunteers who asked to join an event you run.">
            <Card className="divide-y divide-line">
              {joinRequests.map(({ seat, person, event }) => (
                <div key={seat.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                  <Avatar user={person} size="sm" />
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="truncate text-[13.5px]">
                      <Link href={`/u/${person.handle ?? person.id}`} className="font-semibold hover:text-primary-text">
                        {fullName(person)}
                      </Link>
                      <span className="text-ink-muted"> wants to join </span>
                      <Link href={eventHref(event.id)} className="font-semibold hover:text-primary-text">
                        {event.title}
                      </Link>
                    </p>
                    <p className="truncate text-[12.5px] text-ink-muted">{seat.note ? `“${seat.note}” · ` : ""}{formatRelative(seat.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ConfirmButton action={reviewJoinRequest} payload={{ seatId: seat.id, answer: "accept" }} size="sm">
                      <Check /> Accept
                    </ConfirmButton>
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
          <Group title="Invitations" hint="The organisers picked you for these. Accept to take the seat.">
            <div className={grid}>
              {invites.map(({ seat, event, chapterNames }) => (
                <ProjectTile
                  key={event.id}
                  event={event}
                  chapterNames={chapterNames}
                  href={eventHref(event.id)}
                  badge={
                    <Badge color="amber" size="xs">
                      Invited as {seat.role}
                    </Badge>
                  }
                  footer={
                    <>
                      <ConfirmButton action={respondToInvite} payload={{ eventId: event.id, answer: "accept" }} size="sm">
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
          <Group title="Events you're on">
            <div className={grid}>
              {registered.map((e) => (
                <ProjectTile
                  key={e.event.id}
                  event={e.event}
                  chapterNames={e.chapterNames}
                  href={eventHref(e.event.id)}
                  badge={
                    <Badge color="mint" size="xs">
                      {e.role}
                    </Badge>
                  }
                />
              ))}
            </div>
          </Group>
        ) : null}

        {requests.length ? (
          <Group title="Requests you sent" hint="Waiting for the organisers to confirm.">
            <div className={grid}>
              {requests.map(({ event, chapterNames }) => (
                <ProjectTile
                  key={event.id}
                  event={event}
                  chapterNames={chapterNames}
                  href={eventHref(event.id)}
                  badge={
                    <Badge color="sky" size="xs">
                      Asked to join
                    </Badge>
                  }
                  footer={
                    <ConfirmButton action={withdrawFromEvent} payload={{ eventId: event.id }} size="sm" variant="ghost" confirm="Take back your request?">
                      Withdraw request
                    </ConfirmButton>
                  }
                />
              ))}
            </div>
          </Group>
        ) : null}

        <Group title="You can still join" hint="Across the Student Branch and its chapters. Finance, publicity and the other teams are added by the people running the event.">
          {available.length ? (
            <div className={grid}>
              {available.map(({ event, chapterNames, ocSize }) => (
                <ProjectTile key={event.id} event={event} chapterNames={chapterNames} href={eventHref(event.id)} ocSize={ocSize} />
              ))}
            </div>
          ) : (
            <Card>
              <EmptyState icon={<FolderOpen />} title="No other projects right now" description="New events show up here once the ExCom approves them." />
            </Card>
          )}
        </Group>
      </div>
    </>
  );
}

export const metadata = { title: "Open events" };
