import { Check } from "lucide-react";
import { setEventStatus } from "@/actions/events";
import type { Event, EventStatus } from "@/db/schema";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { ReportEventDialog } from "@/components/features/report-event-dialog";
import { EVENT_STATUS_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const STEPS: EventStatus[] = ["proposed", "approved", "planning", "scheduled", "completed", "reported"];

type Variant = "primary" | "outline" | "danger";

/** Which statuses the viewer can move the event to from its current state. */
export function nextStatuses(ev: Event, canApprove: boolean, canManage: boolean): { status: EventStatus; label: string; variant: Variant }[] {
  const out: { status: EventStatus; label: string; variant: Variant }[] = [];
  const s = ev.status;
  if (s === "proposed" && canApprove) out.push({ status: "approved", label: "Approve", variant: "primary" });
  if (s === "approved" && canManage) out.push({ status: "planning", label: "Start planning", variant: "primary" });
  if ((s === "approved" || s === "planning") && canManage) out.push({ status: "scheduled", label: "Mark scheduled", variant: s === "planning" ? "primary" : "outline" });
  if ((s === "planning" || s === "scheduled") && canManage) out.push({ status: "completed", label: "Mark completed", variant: "outline" });
  if (s === "cancelled" && canApprove) out.push({ status: "proposed", label: "Reopen as proposal", variant: "outline" });
  if ((s === "proposed" || s === "approved" || s === "planning" || s === "scheduled") && canApprove) {
    out.push({ status: "cancelled", label: "Cancel event", variant: "danger" });
  }
  return out;
}

const NEXT_HINT: Partial<Record<EventStatus, string>> = {
  proposed: "Waiting for an officer to approve.",
  approved: "Approved. Start planning when the committee is ready.",
  planning: "The committee and its teams are working through the board.",
  scheduled: "On the calendar. File the report when it is over.",
  completed: "File the post-event report to close it out.",
  reported: "Done and reported. Nothing left to do.",
};

export function EventStatusBar({ event, canApprove, canManage }: { event: Event; canApprove: boolean; canManage: boolean }) {
  const current = STEPS.indexOf(event.status);
  const actions = nextStatuses(event, canApprove, canManage);
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 animate-fade-up">
      {event.status === "cancelled" ? (
        <div className="text-sm font-semibold text-danger-dark">This event was cancelled.</div>
      ) : (
        <ol className="flex flex-wrap items-center gap-y-2">
          {STEPS.map((step, i) => {
            const done = i < current;
            const active = i === current;
            return (
              <li key={step} className="flex items-center">
                <span
                  className={cn(
                    "flex items-center gap-1.5 rounded-[var(--radius-control)] border px-2.5 py-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] transition-colors",
                    active ? "border-ink bg-ink text-canvas" : done ? "border-success/30 bg-success-soft text-success-dark" : "border-dashed border-line-strong text-ink-muted",
                  )}
                >
                  {done ? <Check className="size-3.5" /> : <span className={cn("size-1.5", active ? "bg-primary animate-pulse" : "bg-current opacity-50")} />}
                  {EVENT_STATUS_LABELS[step]}
                </span>
                {i < STEPS.length - 1 ? <span className={cn("mx-1.5 h-px w-4 sm:w-7", i < current ? "bg-success/70" : "bg-line-strong")} /> : null}
              </li>
            );
          })}
        </ol>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {NEXT_HINT[event.status] ? <p className="mr-auto text-sm text-ink-secondary">{NEXT_HINT[event.status]}</p> : null}
        {canManage && (event.status === "scheduled" || event.status === "completed" || event.status === "reported") ? (
          <ReportEventDialog event={event} variant={event.status === "reported" ? "outline" : "primary"} />
        ) : null}
        {actions.map((a) => (
          <ConfirmButton
            key={a.status}
            action={setEventStatus}
            payload={{ eventId: event.id, status: a.status }}
            confirm={a.status === "cancelled" ? "Cancel this event? Tasks and the OC are kept." : undefined}
            variant={a.variant}
            size="sm"
          >
            {a.label}
          </ConfirmButton>
        ))}
      </div>
    </div>
  );
}
