"use client";

import * as React from "react";
import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { AlertCircle } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

const FormStateContext = React.createContext<ActionState>(null);
const PendingContext = React.createContext(false);

export function useFormState() {
  return React.useContext(FormStateContext);
}

export function useFieldError(name: string) {
  return React.useContext(FormStateContext)?.fieldErrors?.[name];
}

/** True while the surrounding ActionForm's action runs (also in keepValues mode, where useFormStatus can't see it). */
export function useActionPending() {
  return React.useContext(PendingContext);
}

/**
 * <form> bound to a server action with useActionState. Shows toasts on success/failure,
 * exposes field errors to <Field>, optionally resets on success.
 *
 * `keepValues` submits through onSubmit instead of the form's action prop. React resets a form
 * after its action finishes, even when the action returned an error; this keeps what the person
 * typed so they only fix the one field that was wrong.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  onSuccess,
  silent,
  keepValues,
  ...rest
}: Omit<React.FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit"> & {
  action: Action;
  resetOnSuccess?: boolean;
  onSuccess?: (state: NonNullable<ActionState>) => void;
  /** Skip toasts (e.g. inline forms that show their own feedback). */
  silent?: boolean;
  keepValues?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const seen = useRef<ActionState>(null);

  useEffect(() => {
    if (!state || state === seen.current) return;
    seen.current = state;
    if (state.ok) {
      if (state.message && !silent) toast.success(state.message);
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.(state);
    } else if (state.error && !state.fieldErrors && !silent) {
      toast.error(state.error);
    }
  }, [state, resetOnSuccess, onSuccess, silent]);

  const onSubmit = keepValues
    ? (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter;
        const data = new FormData(e.currentTarget, submitter);
        React.startTransition(() => formAction(data));
      }
    : undefined;

  return (
    <FormStateContext.Provider value={state}>
      <PendingContext.Provider value={pending}>
        <form ref={ref} action={keepValues ? undefined : formAction} onSubmit={onSubmit} className={cn(className)} {...rest}>
          {children}
        </form>
      </PendingContext.Provider>
    </FormStateContext.Provider>
  );
}

/** Inline error banner for the surrounding ActionForm. */
export function FormError({ className }: { className?: string }) {
  const state = useFormState();
  if (!state || state.ok || !state.error) return null;
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2.5 rounded-[var(--radius-control)] border border-danger-bg bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger-dark animate-fade-in",
        className,
      )}
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <span>{state.error}</span>
    </div>
  );
}
