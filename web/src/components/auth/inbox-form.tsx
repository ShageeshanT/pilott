"use client";

import * as React from "react";
import type { ActionState } from "@/lib/action-state";
import { CheckInbox } from "@/components/auth/check-inbox";
import { ActionForm } from "@/components/ui/action-form";

/** A form that makes way for "Check your inbox" once its action has emailed a link. */
export function InboxForm({
  joining,
  intro,
  children,
  ...form
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  /** The person has an account but no password of their own yet. */
  joining?: boolean;
  /** The page's heading, when it is about this form and should go with it. */
  intro?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  if (sentTo) return <CheckInbox email={sentTo} joining={joining} alone={!!intro} />;
  return (
    <>
      {intro}
      <ActionForm {...form} onSuccess={(state) => setSentTo(state.data?.sentTo ?? null)} silent>
        {children}
      </ActionForm>
    </>
  );
}
