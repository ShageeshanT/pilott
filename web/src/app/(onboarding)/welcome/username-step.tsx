"use client";

import * as React from "react";
import { ArrowRight, BadgeCheck, Loader2 } from "lucide-react";
import { signOut } from "@/actions/auth";
import { chooseUsername } from "@/actions/profile";
import { ClerkSignOutContext } from "@/components/auth/sign-out-context";
import { UsernameField, useHandleStatus } from "@/components/auth/username-field";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Avatar, type AvatarUser } from "@/components/ui/avatar";
import { SubmitButton } from "@/components/ui/submit-button";

export type Membership = { number: string; paid: boolean; programme: string | null; graduating: number | null };

/**
 * The one question after a first Google sign-in. Google gave the name, photo and email; the email
 * found the IEEE membership; all that is left is the username.
 */
export function UsernameStep({ avatar, email, firstName, handle: saved, membership }: { avatar: AvatarUser; email: string; firstName: string; handle: string | null; membership: Membership | null }) {
  const [handle, setHandle] = React.useState(saved ?? "");
  const status = useHandleStatus(handle, saved);
  const studies = membership ? [membership.programme, membership.graduating].filter(Boolean).join(" · ") : "";

  return (
    <>
      <div className="flex items-center gap-4">
        <Avatar user={avatar} size="xl" className="shrink-0" />
        <div className="min-w-0">
          <h1 className="break-words text-[1.6rem] short:text-[1.4rem]">Welcome, {firstName}</h1>
          <p className="mt-1 truncate text-[13px] text-ink-secondary">{email}</p>
        </div>
      </div>

      {membership ? (
        <div className="card mt-5 flex items-start gap-3 p-3.5 short:mt-3 short:py-3">
          <BadgeCheck className="mt-0.5 size-5 shrink-0 text-primary-text" />
          <div className="min-w-0 text-[13px]">
            <p className="font-medium">
              IEEE member #{membership.number}
              <span className={membership.paid ? "ml-2 font-semibold text-success-dark" : "ml-2 font-semibold text-warning-dark"}>{membership.paid ? "Paid" : "Payment due"}</span>
            </p>
            <p className="mt-0.5 break-words text-ink-secondary">{studies || "Found on the branch roster by your email."}</p>
          </div>
        </div>
      ) : (
        <div className="mt-4 text-[13px] text-ink-secondary short:mt-2.5">
          <p>This email isn&apos;t on the IEEE roster, so you join as a volunteer. Is your membership under another address?</p>
          <SwitchAccount />
        </div>
      )}

      <ActionForm action={chooseUsername} className="mt-5 space-y-3.5 short:mt-3 low:grid low:grid-cols-[1fr_13rem] low:items-center low:gap-3 low:space-y-0" silent>
        <FormError className="low:col-span-2" />
        <UsernameField value={handle} status={status} onChange={setHandle} autoFocus />
        <SubmitButton className="w-full" variant="gradient" size="xl" pendingText="Saving…" disabled={status.kind !== "available"}>
          Continue <ArrowRight />
        </SubmitButton>
      </ActionForm>
    </>
  );
}

/** Signed in with a private Gmail by mistake: out of Google's session here and back to the start. */
function SwitchAccount() {
  const clerkSignOut = React.useContext(ClerkSignOutContext);
  const [pending, start] = React.useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await clerkSignOut?.();
          await signOut();
        })
      }
      className="mt-0.5 inline-flex min-h-6 items-center gap-1.5 font-medium text-primary-text underline-offset-4 hover:underline touch:min-h-10"
    >
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : null} Use another Google account
    </button>
  );
}
