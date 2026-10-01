"use client";

import * as React from "react";
import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Loader2, RotateCw } from "lucide-react";
import { resendEmailCode, verifyEmail } from "@/actions/auth";
import { cn } from "@/lib/utils";

const LENGTH = 6;

/**
 * Six boxes over one real input (so paste, autofill from the mail app and the phone keyboard's
 * one-time-code suggestion all work). The code is checked as soon as the sixth digit lands.
 */
export function VerifyForm({ serverNow, resendAt, cooldownSeconds, notice }: { serverNow: number; resendAt: number; cooldownSeconds: number; notice?: string | null }) {
  const [state, verify, verifying] = useActionState(verifyEmail, null);
  const [resendState, resend, resending] = useActionState(resendEmailCode, null);
  const [code, setCode] = React.useState("");
  const [focused, setFocused] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // A ticking clock for the resend countdown. It starts from the server's time so the first
  // render matches the HTML.
  const [now, setNow] = React.useState(serverNow);
  React.useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // After a wrong code, clear the boxes so the next attempt starts fresh.
  const [seen, setSeen] = React.useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state && !state.ok) setCode("");
  }

  const submit = (value: string) => {
    const data = new FormData();
    data.set("code", value);
    React.startTransition(() => verify(data));
  };

  const onChange = (raw: string) => {
    const value = raw.replace(/\D/g, "").slice(0, LENGTH);
    setCode(value);
    if (value.length === LENGTH && !verifying) submit(value);
  };

  const sentAt = resendState?.ok && resendState.data?.sentAt ? Number(resendState.data.sentAt) : 0;
  const readyAt = Math.max(resendAt, sentAt ? sentAt + cooldownSeconds * 1000 : 0);
  const wait = Math.max(0, Math.ceil((readyAt - now) / 1000));
  const error = state && !state.ok ? state.error : null;
  const active = Math.min(code.length, LENGTH - 1);

  return (
    <div className="mt-5">
      {notice && !resendState ? (
        <p className="mb-3 flex items-start gap-2 rounded-[var(--radius-control)] bg-warning-soft px-3 py-2 text-[12.5px] text-warning-dark">
          <AlertCircle className="mt-px size-3.5 shrink-0" /> {notice}
        </p>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === LENGTH) submit(code);
        }}
      >
        <label htmlFor="otp" className="sr-only">
          6-digit code
        </label>
        <div className="relative" onClick={() => inputRef.current?.focus()}>
          <div className="grid grid-cols-6 gap-2" aria-hidden>
            {Array.from({ length: LENGTH }, (_, i) => {
              const digit = code[i];
              const isActive = focused && i === active && !verifying;
              return (
                <div
                  key={i}
                  className={cn(
                    "flex h-12 items-center justify-center rounded-[var(--radius-control)] border bg-canvas/60 font-mono text-[1.35rem] font-medium tabular-nums transition-[border-color,box-shadow] duration-150",
                    error ? "border-danger/70" : isActive ? "border-primary-text ring-[3px] ring-primary/25" : digit ? "border-line-strong" : "border-line",
                  )}
                >
                  {digit ?? (isActive ? <span className="h-5 w-px animate-pulse bg-ink" /> : null)}
                </div>
              );
            })}
          </div>
          <input
            ref={inputRef}
            id="otp"
            name="code"
            value={code}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={LENGTH}
            autoFocus
            disabled={verifying}
            aria-invalid={!!error}
            aria-describedby="otp-status"
            className="absolute inset-0 size-full cursor-text opacity-0"
          />
        </div>

        <div id="otp-status" aria-live="polite" className="mt-2 min-h-[18px] text-[12.5px]">
          {verifying ? (
            <span className="inline-flex items-center gap-1.5 text-ink-secondary">
              <Loader2 className="size-3.5 animate-spin" /> Checking…
            </span>
          ) : error ? (
            <span className="font-medium text-danger">{error}</span>
          ) : resendState?.ok ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-success-dark">
              <CheckCircle2 className="size-3.5" /> {resendState.message}
            </span>
          ) : resendState && !resendState.ok ? (
            <span className="font-medium text-danger">{resendState.error}</span>
          ) : null}
        </div>
      </form>

      <div className="mt-2 flex items-center justify-between gap-3 text-[12.5px] text-ink-secondary">
        <span>Didn&apos;t get it? Check spam, or</span>
        <button
          type="button"
          onClick={() => React.startTransition(() => resend())}
          disabled={wait > 0 || resending}
          className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-line-strong px-3 py-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-ink transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:text-ink-muted"
        >
          {resending ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCw className="size-3.5" />}
          {wait > 0 ? `Resend in ${wait}s` : "Send a new code"}
        </button>
      </div>
    </div>
  );
}
