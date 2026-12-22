import { Check, Lock } from "lucide-react";
import { setEventStatus } from "@/actions/events";
import type { Event, EventStatus } from "@/db/schema";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EVENT_STATUS_LABELS } from "@/lib/constants";
import { eventTiming } from "@/lib/event-places";
import { cn, formatDate } from "@/lib/utils";

const STEPS: EventStatus[] = ["proposed", "approved", "planning", "scheduled", "completed", "reported"];

type Variant = "primary" | "outline" | "danger";

/** Which statuses the viewer can move the event to from its current state. */
export function nextStatuses(ev: Event, canApprove: boolean, canManage: boolean): { status: EventStatus; label: string; variant: Variant }[] {
  const out: { status: EventStatus; label: string; variant: Variant }[] = [];
  const s = ev.status;
  if (s === "proposed" && canApprove) out.push({ status: "approved", label: "Approve", variant: "primary" });
  if (s === "approved" && canManage) out.push({ status: "planning", label: "Start planning", variant: "primary" });
  if ((s === "approved" || s === "planning") && canManage) out.push({ status: "scheduled", label: "Mark scheduled", variant: s === "planning" ? "primary" : "outline" });
  // The main button once the day has come; before that it is easy to press by mistake.
  if ((s === "planning" || s === "scheduled") && canManage) out.push({ status: "completed", label: "Mark completed", variant: s === "scheduled" && eventTiming(ev) !== "ahead" ? "primary" : "outline" });
  if (s === "cancelled" && canApprove) out.push({ status: "proposed", label: "Reopen as proposal", variant: "outline" });
  if ((s === "proposed" || s === "approved" || s === "planning" || s === "scheduled") && canApprove) {
    out.push({ status: "cancelled", label: "Cancel event", variant: "danger" });
  }
  return out;
}

const NEXT_HINT: Partial<Record<EventStatus, string>> = {
  proposed: "Waiting for the ExCom to approve it.",
  approved: "Approved. Start planning when the committee is ready.",
  planning: "The committee and its teams are getting it ready.",
  scheduled: "On the calendar. Mark it completed when it is over.",
  completed: "It is over. Next, the report and everyone's hours.",
  reported: "The report is in. Next, verify the hours and close it.",
};

/** The same steps for someone who only follows the event: what is happening, not what to press. */
const FOLLOW_HINT: Partial<Record<EventStatus, string>> = {
  proposed: "Waiting for the ExCom to approve it.",
  approved: "Approved. Planning starts soon.",
  planning: "The committee and its teams are getting it ready.",
  scheduled: "It is on the calendar.",
  completed: "It is over. The committee is wrapping it up.",
  reported: "It is over. The committee is checking everyone's hours.",
};

const CONFIRM: Partial<Record<EventStatus, string>> = {
  cancelled: "Cancel this event? Everyone on it is told. Its tasks and people are kept.",
  completed: "Mark it as completed? Everyone who worked on it is asked to add their hours. This can't be undone.",
};

export function EventStatusBar({ event, canApprove, canManage }: { event: Event; canApprove: boolean; canManage: boolean }) {
  const current = STEPS.indexOf(event.status);
  const actions = event.closedAt ? [] : nextStatuses(event, canApprove, canManage);
  const hint = event.closedAt ? `Closed ${formatDate(event.closedAt)}. Its people and hours are final.` : (canManage || canApprove ? NEXT_HINT : FOLLOW_HINT)[event.status];
  return (
    <div className="card bg-surface p-5 max-sm:p-4">
      {event.status === "cancelled" ? (
        <div className="text-sm font-semibold text-danger-dark">This event was cancelled.</div>
      ) : (
        <>
          {/* Phones: one line and a bar. Six pills would take three rows there. */}
          <div className="sm:hidden">
            <p className="flex items-center gap-1.5 text-[14px] font-semibold">
              {event.closedAt ? <Lock className="size-4 text-ink-muted" /> : null}
              {event.closedAt ? "Closed" : EVENT_STATUS_LABELS[event.status]}
              {event.closedAt ? null : (
                <span className="font-normal text-ink-muted">
                  · step {current + 1} of {STEPS.length}
                </span>
              )}
            </p>
            <div aria-hidden className="mt-2.5 flex gap-1">
              {STEPS.map((step, i) => (
                <span key={step} className={cn("h-1.5 flex-1 rounded-full", i < current || event.closedAt ? "bg-success" : i === current ? "bg-primary" : "bg-line-strong")} />
              ))}
            </div>
          </div>
          <ol className="hidden flex-wrap items-center gap-y-2 sm:flex">
            {STEPS.map((step, i) => {
              const done = i < current || !!event.closedAt;
              const active = i === current && !event.closedAt;
              return (
                <li key={step} className="flex items-center" aria-current={active ? "step" : undefined}>
                  <span
                    className={cn(
                      "flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors",
                      active ? "bg-primary text-on-primary" : done ? "bg-success-bg text-success-dark" : "bg-raised text-ink-muted",
                    )}
                  >
                    {done ? <Check className="size-3.5" /> : <span className={cn("size-1.5 rounded-full", active ? "bg-white animate-pulse" : "bg-current opacity-50")} />}
                    {EVENT_STATUS_LABELS[step]}
                  </span>
                  {i < STEPS.length - 1 ? <span className={cn("mx-1.5 h-0.5 w-4 rounded-full lg:w-7", i < current ? "bg-success/60" : "bg-line-strong")} /> : null}
                </li>
              );
            })}
          </ol>
        </>
      )}
      {hint || actions.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {hint ? <p className="mr-auto text-sm text-ink-secondary max-sm:basis-full">{hint}</p> : null}
          {actions.map((a) => (
            <ConfirmButton key={a.status} action={setEventStatus} payload={{ eventId: event.id, status: a.status }} confirm={CONFIRM[a.status]} variant={a.variant} size="sm">
              {a.label}
            </ConfirmButton>
          ))}
        </div>
      ) : null}
    </div>
  );
}
