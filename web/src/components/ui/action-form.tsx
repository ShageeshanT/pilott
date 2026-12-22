"use client";

import * as React from "react";
import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { AlertCircle } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { safely } from "@/lib/safely";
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

/** True while the surrounding ActionForm's action runs (useFormStatus can't see it, see ActionForm). */
export function useActionPending() {
  return React.useContext(PendingContext);
}

/**
 * <form> bound to a server action with useActionState. Shows toasts on success/failure,
 * exposes field errors to <Field>, optionally resets on success.
 *
 * It submits through onSubmit rather than the form's action prop. React resets a form after its
 * action finishes, even when the action returned an error; this way everything the person typed
 * stays put and they only fix the one field that was wrong.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  onSuccess,
  silent,
  ...rest
}: Omit<React.FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit" | "onChange"> & {
  action: Action;
  resetOnSuccess?: boolean;
  onSuccess?: (state: NonNullable<ActionState>) => void;
  /** Skip toasts (e.g. inline forms that show their own feedback). */
  silent?: boolean;
}) {
  // The message goes out here and not in the effect below. A form often disappears when it succeeds
  // (you asked to join, so the button is gone), and then its effects never run.
  const [state, formAction, pending] = useActionState(async (prev: ActionState, data: FormData) => {
    const next = await safely(() => action(prev, data));
    if (!silent && next?.ok && next.message) toast.success(next.message);
    else if (!silent && next?.error && !next.fieldErrors) toast.error(next.error);
    return next;
  }, null);
  const ref = useRef<HTMLFormElement>(null);
  const seen = useRef<ActionState>(null);
  // Fields changed since the last answer: what it said about them no longer holds, so it goes away.
  const [edited, setEdited] = React.useState<{ of: ActionState; names: string[] }>({ of: null, names: [] });
  const shown = React.useMemo<ActionState>(() => {
    if (!state?.fieldErrors || edited.of !== state) return state;
    const left = Object.entries(state.fieldErrors).filter(([name]) => !edited.names.includes(name));
    return left.length ? { ...state, fieldErrors: Object.fromEntries(left) } : { ...state, error: undefined, fieldErrors: undefined };
  }, [state, edited]);

  useEffect(() => {
    if (!state || state === seen.current) return;
    seen.current = state;
    if (!state.ok) return;
    if (resetOnSuccess) ref.current?.reset();
    onSuccess?.(state);
  }, [state, resetOnSuccess, onSuccess]);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(e.currentTarget, submitter);
    React.startTransition(() => formAction(data));
  };

  const onChange = (e: React.FormEvent<HTMLFormElement>) => {
    const { name } = e.target as HTMLInputElement;
    if (!name || !state?.fieldErrors?.[name]) return;
    setEdited((was) => (was.of !== state ? { of: state, names: [name] } : was.names.includes(name) ? was : { of: state, names: [...was.names, name] }));
  };

  return (
    <FormStateContext.Provider value={shown}>
      <PendingContext.Provider value={pending}>
        <form ref={ref} onSubmit={onSubmit} onChange={onChange} className={cn(className)} {...rest}>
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
        "flex items-start gap-2.5 rounded-2xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger-dark animate-fade-in",
        className,
      )}
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <span>{state.error}</span>
    </div>
  );
}
