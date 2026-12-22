"use client";

import * as React from "react";
import { ArrowRight } from "lucide-react";
import { signUp } from "@/actions/auth";
import { CheckInbox } from "@/components/auth/check-inbox";
import { UsernameField, useHandleStatus } from "@/components/auth/username-field";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { normalizeHandle } from "@/lib/handle-format";
import { cn } from "@/lib/utils";

export function SignUpForm({ branches, confirm }: { branches: { id: string; name: string }[]; /** What we email to confirm the address, if anything. */ confirm: "link" | "code" | null }) {
  const only = branches.length === 1 ? branches[0] : null;
  const [first, setFirst] = React.useState("");
  const [last, setLast] = React.useState("");
  const [handle, setHandle] = React.useState("");
  // Until they type their own, the username follows their name.
  const [ownHandle, setOwnHandle] = React.useState(false);
  const status = useHandleStatus(handle);
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  // Held sideways, a phone shows two columns: with three fields the button takes the fourth place.
  const fits = confirm === "link" && !!only;

  const onName = (nextFirst: string, nextLast: string) => {
    setFirst(nextFirst);
    setLast(nextLast);
    if (!ownHandle) setHandle(normalizeHandle(`${nextFirst} ${nextLast}`));
  };

  if (sentTo) return <CheckInbox email={sentTo} joining />;
  return (
    <ActionForm action={signUp} onSuccess={(state) => setSentTo(state.data?.sentTo ?? null)} className="mt-4 space-y-3 short:mt-2.5 short:space-y-2 low:grid low:grid-cols-2 low:gap-x-3 low:gap-y-2 low:space-y-0" silent>
      <FormError />
      <div className="grid grid-cols-2 gap-2.5">
        <Field name="firstName" label="First name">
          <Input autoComplete="given-name" required autoFocus value={first} onChange={(e) => onName(e.target.value, last)} maxLength={60} />
        </Field>
        <Field name="lastName" label="Last name">
          <Input autoComplete="family-name" required value={last} onChange={(e) => onName(first, e.target.value)} maxLength={60} />
        </Field>
      </div>
      <Field name="email" label="IEEE email" hint={confirm === "link" ? "We'll email you a link to choose your password." : confirm === "code" ? "We'll send a code to confirm it." : undefined}>
        <Input type="email" autoComplete="email" placeholder="you@my.sliit.lk" required maxLength={120} />
      </Field>
      <UsernameField
        value={handle}
        status={status}
        onChange={(next) => {
          setOwnHandle(true);
          setHandle(next);
        }}
      />
      {confirm === "link" ? null : (
        <Field name="password" label="Password">
          <PasswordInput autoComplete="new-password" required minLength={8} maxLength={100} placeholder="At least 8 characters" />
        </Field>
      )}
      {only ? (
        <input type="hidden" name="branchId" value={only.id} />
      ) : (
        <Field name="branchId" label="Student branch">
          <Select required defaultValue="">
            <option value="" disabled>
              {branches.length ? "Choose your student branch" : "No branches registered yet"}
            </option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <SubmitButton className={cn("w-full", fits ? "low:self-center" : "low:col-span-2")} variant="gradient" size="xl" pendingText="Creating account…" disabled={!branches.length || status.kind !== "available"}>
        Create account <ArrowRight />
      </SubmitButton>
    </ActionForm>
  );
}
