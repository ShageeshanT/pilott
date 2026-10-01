"use client";

import { setEventStatus } from "@/actions/events";
import { ConfirmButton } from "@/components/ui/confirm-button";

/** One click. The server still checks that this person may approve this event. */
export function ApproveEventButton({ eventId, size = "xs" }: { eventId: string; size?: "xs" | "sm" }) {
  return (
    <ConfirmButton action={setEventStatus} payload={{ eventId, status: "approved" }} variant="primary" size={size}>
      Approve
    </ConfirmButton>
  );
}
