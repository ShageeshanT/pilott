import { UserRoundSearch } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { waitingOnEvent } from "@/lib/past-volunteering";
import { pluralize } from "@/lib/utils";
import type { InvitePerson } from "./event-dialogs";
import { LinkAccountDialog } from "./link-account-dialog";

type Waiting = Awaited<ReturnType<typeof waitingOnEvent>>;

/** Shown before the rest folds away. */
const FIRST = 6;

/** People from the branch's old volunteer form who worked on this event and have not signed up. For whoever runs the event. */
export function WaitingCard({ waiting, people }: { waiting: Waiting; /** Everyone to link them to. Null unless the viewer is on the SB ExCom. */ people: InvitePerson[] | null }) {
  if (!waiting.length) return null;
  const row = (w: Waiting[number]) => (
    <li key={w.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl px-2 py-2 hover:bg-hover">
      <span className="min-w-0 flex-1 basis-28">
        <span className="block break-words text-sm font-semibold">{w.fullName}</span>
        <span className="block break-words text-xs text-ink-muted">{w.role}</span>
      </span>
      {people ? <LinkAccountDialog volunteer={{ id: w.id, name: w.fullName, events: w.events, wrote: [...w.studentIds, ...w.emails] }} people={people} /> : null}
    </li>
  );
  const rest = waiting.slice(FIRST);
  return (
    <Card id="waiting" className="scroll-mt-6">
      <CardHeader
        title="Not signed up yet"
        icon={<UserRoundSearch />}
        description={`${pluralize(waiting.length, "person", "people")} from the volunteer form. This event goes on their record when they sign up with the email they wrote there.`}
      />
      <CardContent className="pb-4 pt-0">
        <ul className="grid gap-x-4 gap-y-1 md:grid-cols-2">{waiting.slice(0, FIRST).map(row)}</ul>
        {rest.length ? (
          <details className="group mt-2">
            <summary className={buttonVariants({ variant: "outline", size: "sm", className: "cursor-pointer select-none marker:content-none [&::-webkit-details-marker]:hidden" })}>
              <span className="group-open:hidden">Show {rest.length} more</span>
              <span className="hidden group-open:inline">Show fewer</span>
            </summary>
            <ul className="mt-2 grid gap-x-4 gap-y-1 md:grid-cols-2">{rest.map(row)}</ul>
          </details>
        ) : null}
      </CardContent>
    </Card>
  );
}
