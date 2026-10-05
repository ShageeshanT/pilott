"use client";

import * as React from "react";
import { ArrowRight, Check, Loader2, X } from "lucide-react";
import { signUp } from "@/actions/auth";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { handleProblem, normalizeHandle, tidyHandleInput } from "@/lib/handle-format";
import { cn } from "@/lib/utils";

type Check = { handle: string; available: boolean; message: string; suggestion?: string };
type HandleStatus =
  | { kind: "empty" }
  | { kind: "invalid"; message: string }
  | { kind: "checking" }
  | { kind: "available" }
  | { kind: "taken"; suggestion?: string }
  | { kind: "error" };

/** Asks the server whether the username is free, 300ms after typing stops. */
function useHandleStatus(handle: string): HandleStatus {
  const [check, setCheck] = React.useState<Check | null>(null);
  const [failed, setFailed] = React.useState<string | null>(null);
  const problem = handle ? handleProblem(handle) : null;

  React.useEffect(() => {
    if (!handle || problem) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/handle?u=${encodeURIComponent(handle)}`, { signal: ctrl.signal, cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        setCheck({ handle, ...(await res.json()) });
        setFailed(null);
      } catch {
        if (!ctrl.signal.aborted) setFailed(handle);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [handle, problem]);

  if (!handle) return { kind: "empty" };
  if (problem) return { kind: "invalid", message: problem };
  if (failed === handle) return { kind: "error" };
  if (!check || check.handle !== handle) return { kind: "checking" };
  return check.available ? { kind: "available" } : { kind: "taken", suggestion: check.suggestion };
}

/** `flush` drops the top gap when the Google button and divider already sit above the form. */
export function SignUpForm({ branches, emailCodes, flush }: { branches: { id: string; name: string }[]; emailCodes: boolean; flush?: boolean }) {
  const only = branches.length === 1 ? branches[0] : null;
  const [first, setFirst] = React.useState("");
  const [last, setLast] = React.useState("");
  const [handle, setHandle] = React.useState("");
  // Until they type their own, the username follows their name.
  const [ownHandle, setOwnHandle] = React.useState(false);
  const status = useHandleStatus(handle);

  const onName = (nextFirst: string, nextLast: string) => {
    setFirst(nextFirst);
    setLast(nextLast);
    if (!ownHandle) setHandle(normalizeHandle(`${nextFirst} ${nextLast}`));
  };

  return (
    <ActionForm action={signUp} className={flush ? "space-y-3" : "mt-5 space-y-3"} silent>
      <FormError />
      <div className="grid grid-cols-2 gap-2.5">
        <Field name="firstName" label="First name">
          <Input autoComplete="given-name" required autoFocus value={first} onChange={(e) => onName(e.target.value, last)} maxLength={60} />
        </Field>
        <Field name="lastName" label="Last name">
          <Input autoComplete="family-name" required value={last} onChange={(e) => onName(first, e.target.value)} maxLength={60} />
        </Field>
      </div>
      <Field name="email" label="IEEE email" hint={emailCodes ? "We'll send a code to confirm it." : undefined}>
        <Input type="email" autoComplete="email" placeholder="you@my.sliit.lk" required maxLength={120} />
      </Field>
      <Field name="handle" label="Username" hint={<HandleHint status={status} handle={handle} onPick={(h) => { setOwnHandle(true); setHandle(h); }} />}>
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13.5px] text-ink-muted">@</span>
          <Input
            value={handle}
            onChange={(e) => {
              setOwnHandle(true);
              setHandle(tidyHandleInput(e.target.value));
            }}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={30}
            placeholder="your-name"
            className={cn("pl-8 pr-9", status.kind === "available" && "border-success/60 focus:border-success focus:ring-success/20")}
            aria-describedby="handle-status"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
            {status.kind === "checking" ? (
              <Loader2 className="size-4 animate-spin text-ink-muted" />
            ) : status.kind === "available" ? (
              <span className="flex size-[18px] items-center justify-center rounded-full bg-success text-canvas animate-pop">
                <Check className="size-3" strokeWidth={3} />
              </span>
            ) : status.kind === "taken" || status.kind === "invalid" ? (
              <X className="size-4 text-danger" />
            ) : null}
          </span>
        </div>
      </Field>
      <Field name="password" label="Password">
        <PasswordInput autoComplete="new-password" required minLength={8} maxLength={100} placeholder="At least 8 characters" />
      </Field>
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
      <SubmitButton className="w-full" variant="gradient" size="xl" pendingText="Creating account…" disabled={!branches.length || status.kind !== "available"}>
        Create account <ArrowRight />
      </SubmitButton>
    </ActionForm>
  );
}

function HandleHint({ status, handle, onPick }: { status: HandleStatus; handle: string; onPick: (h: string) => void }) {
  const base = "inline-flex items-center gap-1";
  let body: React.ReactNode;
  switch (status.kind) {
    case "empty":
      body = "Letters, numbers and dashes. It's your profile link.";
      break;
    case "invalid":
      body = <span className="font-medium text-danger">{status.message}</span>;
      break;
    case "checking":
      body = "Checking…";
      break;
    case "available":
      body = <span className="font-semibold text-success-dark">@{handle} is available</span>;
      break;
    case "taken":
      body = (
        <span className={base}>
          <span className="font-medium text-danger">@{handle} is taken.</span>
          {status.suggestion ? (
            <button type="button" onClick={() => onPick(status.suggestion!)} className="font-semibold text-primary-text hover:underline">
              Use @{status.suggestion}
            </button>
          ) : null}
        </span>
      );
      break;
    case "error":
      body = <span className="text-warning-dark">Could not check right now. Keep typing to retry.</span>;
      break;
  }
  return (
    <span id="handle-status" aria-live="polite">
      {body}
    </span>
  );
}
