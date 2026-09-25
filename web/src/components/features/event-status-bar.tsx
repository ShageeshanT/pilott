import { Check } from "lucide-react";
import { setEventStatus } from "@/actions/events";
import type { Event, EventStatus } from "@/db/schema";
import { ConfirmButton } from "@/components/ui/confirm-button";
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
  if ((s === "planning" || s === "scheduled") && canManage) out.push({ status: "completed", label: "Mark completed", variant: s === "scheduled" ? "primary" : "outline" });
  if (s === "completed" && canManage && ev.reportSubmittedAt) out.push({ status: "reported", label: "Mark reported", variant: "primary" });
  if (s === "cancelled" && canApprove) out.push({ status: "proposed", label: "Reopen as proposal", variant: "outline" });
  if ((s === "proposed" || s === "approved" || s === "planning" || s === "scheduled") && canApprove) {
    out.push({ status: "cancelled", label: "Cancel event", variant: "danger" });
  }
  return out;
}

const NEXT_HINT: Partial<Record<EventStatus, string>> = {
  proposed: "Waiting for an officer to approve.",
  approved: "Approved. Start planning when the OC is ready.",
  planning: "The OC is working through the board.",
  scheduled: "On the calendar. Mark it completed afterwards.",
  completed: "Fill in the post-event report below, then mark it reported.",
  reported: "Done and reported. Nothing left to do.",
};

export function EventStatusBar({ event, canApprove, canManage }: { event: Event; canApprove: boolean; canManage: boolean }) {
  const current = STEPS.indexOf(event.status);
  const actions = nextStatuses(event, canApprove, canManage);
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-card)] animate-fade-up">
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
                    "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors",
                    active ? "brand-gradient-cool text-white shadow-[var(--shadow-glow)]" : done ? "bg-success-bg text-success-dark" : "bg-hover text-ink-muted",
                  )}
                >
                  {done ? <Check className="size-3.5" /> : <span className={cn("size-1.5 rounded-full", active ? "bg-white" : "bg-current opacity-50")} />}
                  {EVENT_STATUS_LABELS[step]}
                </span>
                {i < STEPS.length - 1 ? <span className={cn("mx-1.5 h-0.5 w-4 rounded-full sm:w-7", i < current ? "bg-success" : "bg-line")} /> : null}
              </li>
            );
          })}
        </ol>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {NEXT_HINT[event.status] ? <p className="mr-auto text-sm text-ink-secondary">{NEXT_HINT[event.status]}</p> : null}
        {actions.map((a) => (
          <ConfirmButton
            key={a.status}
            action={setEventStatus}
            payload={{ eventId: event.id, status: a.status }}
            confirm={a.status === "cancelled" ? "Cancel this event? Tasks and the OC are kept." : undefined}
            variant={a.variant}
            size="sm"
            pill
          >
            {a.label}
          </ConfirmButton>
        ))}
      </div>
    </div>
  );
}
