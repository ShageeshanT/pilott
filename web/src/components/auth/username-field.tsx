"use client";

import * as React from "react";
import { Check, Loader2, X } from "lucide-react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { handleProblem, tidyHandleInput } from "@/lib/handle-format";
import { cn } from "@/lib/utils";

type Check = { handle: string; available: boolean; message: string; suggestion?: string };
export type HandleStatus =
  | { kind: "empty" }
  | { kind: "invalid"; message: string }
  | { kind: "checking" }
  | { kind: "available" }
  | { kind: "taken"; suggestion?: string }
  | { kind: "error" };

/** Asks the server whether the username is free, 300ms after typing stops. `mine` is one they already hold. */
export function useHandleStatus(handle: string, mine?: string | null): HandleStatus {
  const [check, setCheck] = React.useState<Check | null>(null);
  const [failed, setFailed] = React.useState<string | null>(null);
  const problem = handle ? handleProblem(handle) : null;

  React.useEffect(() => {
    if (!handle || problem || handle === mine) return;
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
  }, [handle, problem, mine]);

  if (!handle) return { kind: "empty" };
  if (problem) return { kind: "invalid", message: problem };
  if (handle === mine) return { kind: "available" };
  if (failed === handle) return { kind: "error" };
  if (!check || check.handle !== handle) return { kind: "checking" };
  return check.available ? { kind: "available" } : { kind: "taken", suggestion: check.suggestion };
}

/** The @username box, with a live answer on whether the name is free. */
export function UsernameField({ value, status, onChange, autoFocus }: { value: string; status: HandleStatus; onChange: (next: string) => void; autoFocus?: boolean }) {
  return (
    <Field name="handle" label="Username" hint={<HandleHint status={status} handle={value} onPick={onChange} />}>
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13.5px] text-ink-muted">@</span>
        <Input
          value={value}
          onChange={(e) => onChange(tidyHandleInput(e.target.value))}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          autoFocus={autoFocus}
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
            <X className="size-4 text-danger-dark" />
          ) : null}
        </span>
      </div>
    </Field>
  );
}

function HandleHint({ status, handle, onPick }: { status: HandleStatus; handle: string; onPick: (h: string) => void }) {
  let body: React.ReactNode;
  switch (status.kind) {
    case "empty":
      body = "Letters, numbers and dashes. It's your profile link.";
      break;
    case "invalid":
      body = <span className="font-medium text-danger-dark">{status.message}</span>;
      break;
    case "checking":
      body = "Checking…";
      break;
    case "available":
      body = <span className="font-semibold text-success-dark">@{handle} is available</span>;
      break;
    case "taken":
      body = (
        <span className="inline-flex flex-wrap items-center gap-x-1.5">
          <span className="font-medium text-danger-dark">@{handle} is taken.</span>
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
