"use client";

import { ArrowDownToLine, ArrowUpToLine, UserMinus } from "lucide-react";
import { removeRole, setTeamRole } from "@/actions/roles";
import { ConfirmButton } from "@/components/ui/confirm-button";

export function RemoveRoleButton({ assignmentId, label, confirm }: { assignmentId: string; label?: string; confirm?: string }) {
  return (
    <ConfirmButton action={removeRole} payload={{ assignmentId }} confirm={confirm ?? "Remove this role?"} variant="ghost" size="icon-sm" aria-label={label ?? "Remove"} title={label ?? "Remove"}>
      <UserMinus />
    </ConfirmButton>
  );
}

export function ToggleLeadButton({ assignmentId, isLead }: { assignmentId: string; isLead: boolean }) {
  return (
    <ConfirmButton
      action={setTeamRole}
      payload={{ assignmentId, role: isLead ? "member" : "lead" }}
      variant="ghost"
      size="icon-sm"
      aria-label={isLead ? "Make team member" : "Make team lead"}
      title={isLead ? "Make team member" : "Make team lead"}
    >
      {isLead ? <ArrowDownToLine /> : <ArrowUpToLine />}
    </ConfirmButton>
  );
}
