"use client";

import * as React from "react";

/**
 * Set by <Field>, read by Input/Select/Textarea/Checkbox so they pick up name, id and
 * validity without cloneElement (which is unreliable across the RSC/SSR boundary).
 */
export const FieldContext = React.createContext<{ name: string; id: string; invalid: boolean } | null>(null);

export function useFieldProps<T extends { name?: string; id?: string; "aria-invalid"?: React.AriaAttributes["aria-invalid"] }>(props: T) {
  const ctx = React.useContext(FieldContext);
  return {
    ...props,
    name: props.name ?? ctx?.name,
    id: props.id ?? ctx?.id,
    "aria-invalid": props["aria-invalid"] ?? (ctx?.invalid ? true : undefined),
  };
}
