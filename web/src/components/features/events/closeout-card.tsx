import { CheckCircle2, Circle, Lock, LockOpen } from "lucide-react";
import { closeEvent, reopenEvent } from "@/actions/closeout";
import type { Event } from "@/db/schema";
import { ReportEventDialog } from "@/components/features/report-event-dialog";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { CLOSEOUT_ITEMS } from "@/lib/constants";
import { cn, formatDate, pluralize } from "@/lib/utils";
import { CloseoutChecks } from "./closeout-checks";

export type HoursState = {
  verified: number;
  /** Written down, still to be verified. These stop the event from closing. */
  waiting: number;
  /** On the event but nothing written down. They miss out once it is closed, but do not stop it. */
  missing: number;
};

/** One of the two things Pilott checks itself: done or not, and the button that gets it done. */
function CheckedRow({ done, title, children, action }: { done: boolean; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
      {done ? <CheckCircle2 aria-label="Done" className="size-5 shrink-0 text-success" /> : <Circle aria-label="Not done yet" className="size-5 shrink-0 text-ink-muted" />}
      <div className="min-w-0 flex-1 basis-44">
        <p className="text-[13.5px] font-semibold">{title}</p>
        <p className="text-[12.5px] text-ink-secondary">{children}</p>
      </div>
      {action}
    </li>
  );
}

/**
 * Wrapping up an event that is over: what Pilott checks (the report, the hours), what the committee
 * ticks, and closing it. Only for the people who run the event.
 */
export function CloseoutCard({ event, hours, closedBy, canClose, canReopen }: { event: Event; hours: HoursState; closedBy: string | null; canClose: boolean; canReopen: boolean }) {
  const closed = !!event.closedAt;
  const reported = event.status === "reported" && !!event.reportSubmittedAt;
  const ticked = CLOSEOUT_ITEMS.filter((i) => event.closeout.includes(i.key)).length;
  const total = CLOSEOUT_ITEMS.length + 2;
  const hoursIn = hours.waiting === 0 && hours.verified > 0;
  const done = ticked + Number(reported) + Number(hoursIn);

  // What the action refuses to close without, and what is only worth a second look.
  const needed = [!reported ? "file the report" : null, hours.waiting ? `verify ${pluralize(hours.waiting, "person's", "people's")} hours` : null].filter(Boolean);
  const unticked = CLOSEOUT_ITEMS.length - ticked;
  const warnings = [
    unticked ? `${pluralize(unticked, "box is", "boxes are")} not ticked yet.` : null,
    hours.missing ? `${pluralize(hours.missing, "person has", "people have")} not added their hours, and can't after this.` : null,
  ].filter(Boolean);

  return (
    <Card id="closeout" className="mt-4 scroll-mt-6">
      <CardHeader
        icon={closed ? <Lock /> : undefined}
        title={closed ? "This event is closed" : "Wrap up this event"}
        description={
          closed
            ? `Closed ${formatDate(event.closedAt)}${closedBy ? ` by ${closedBy}` : ""}. Its people and hours are final.`
            : `${done} of ${total} done. Closing makes everyone's hours final, so their letters can be trusted.`
        }
        actions={
          closed && canReopen ? (
            <ConfirmButton action={reopenEvent} payload={{ eventId: event.id }} size="sm" variant="outline" confirm={`Reopen "${event.title}"? People and hours can change again until someone closes it.`}>
              <LockOpen /> Reopen
            </ConfirmButton>
          ) : null
        }
      />
      <CardContent className="pb-4 pt-0">
        {closed ? null : (
          <ul className="mb-1 divide-y divide-line border-b border-line">
            <CheckedRow done={reported} title="Report filed" action={reported ? null : <ReportEventDialog event={event} />}>
              {reported ? `${pluralize(event.attendeeCount ?? 0, "IEEE member")} came${event.guestCount ? `, with ${pluralize(event.guestCount, "guest")}` : ""}.` : "How many people came, and what was spent."}
            </CheckedRow>
            <CheckedRow
              done={hoursIn}
              title="Hours verified"
              action={
                hours.waiting ? (
                  <ButtonLink href="#feedback" size="sm" variant="secondary">
                    Verify hours
                  </ButtonLink>
                ) : null
              }
            >
              {hours.waiting ? `${pluralize(hours.waiting, "person is", "people are")} waiting for you.` : hours.verified ? `${pluralize(hours.verified, "person", "people")} verified.` : "Nobody has added hours yet."}
              {hours.missing ? ` ${pluralize(hours.missing, "person has", "people have")} not added theirs.` : ""}
            </CheckedRow>
          </ul>
        )}
        <CloseoutChecks eventId={event.id} ticked={event.closeout} locked={closed} />
        {closed ? null : canClose ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-4">
            <p id="closeout-missing" className={cn("min-w-0 flex-1 basis-52 text-[13px]", needed.length ? "font-medium text-warning-dark" : "text-ink-secondary")}>
              {needed.length ? `Before you can close it, ${needed.join(" and ")}.` : ["Ready to close.", ...warnings].join(" ")}
            </p>
            <ConfirmButton
              action={closeEvent}
              payload={{ eventId: event.id }}
              disabled={needed.length > 0}
              aria-describedby="closeout-missing"
              confirm={[`Close "${event.title}"?`, ...warnings, "Nobody can change its people or hours after this. Only the SB ExCom can reopen it."].join("\n\n")}
            >
              <Lock /> Close event
            </ConfirmButton>
          </div>
        ) : (
          <p className="mt-3 border-t border-line pt-4 text-[13px] text-ink-secondary">When this is done, the SB ExCom or your chapter&apos;s ExCom closes the event.</p>
        )}
      </CardContent>
    </Card>
  );
}
