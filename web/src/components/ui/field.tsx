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
}: {
  name: string;
  label: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  const error = useFieldError(name);
  const id = `f-${name.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  const value = React.useMemo(() => ({ name, id, invalid: !!error }), [name, id, error]);
  return (
    <div className={cn("min-w-0", className)}>
      <Label htmlFor={id} className="flex items-baseline justify-between gap-2">
        <span>{label}</span>
        {optional ? <span className="text-[10.5px] font-medium text-ink-muted">Optional</span> : null}
      </Label>
      <FieldContext.Provider value={value}>{children}</FieldContext.Provider>
      {error ? <p className="mt-1 text-[11.5px] font-semibold text-danger">{error}</p> : hint ? <Hint>{hint}</Hint> : null}
    </div>
  );
}
