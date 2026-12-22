"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Hint, Label } from "./input";
import { useFieldError } from "./action-form";
import { FieldContext } from "./field-context";

/**
 * Label + control + inline error. Reads the surrounding ActionForm's field errors by `name`
 * and hands name/id/validity to the control through FieldContext.
 */
export function Field({
  name,
  label,
  hint,
  className,
  children,
  optional,
  hideLabel,
}: {
  name: string;
  label: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
  optional?: boolean;
  /** Keep the label for screen readers only (the placeholder or context says what the field is). */
  hideLabel?: boolean;
  children: React.ReactNode;
}) {
  const error = useFieldError(name);
  const id = `f-${name.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  const value = React.useMemo(() => ({ name, id, invalid: !!error }), [name, id, error]);
  return (
    <div className={cn("min-w-0", className)}>
      <Label htmlFor={id} className={cn("flex items-baseline justify-between gap-2", hideLabel && "sr-only")}>
        <span>{label}</span>
        {optional ? <span className="text-[11.5px] font-normal text-ink-muted">Optional</span> : null}
      </Label>
      <FieldContext.Provider value={value}>{children}</FieldContext.Provider>
      {error ? <p className="mt-1 text-[11.5px] font-medium text-danger-dark">{error}</p> : hint ? <Hint>{hint}</Hint> : null}
    </div>
  );
}
