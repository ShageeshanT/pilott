"use client";

import * as React from "react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** The hours to verify. Follows the volunteer's own number until the officer types another one, which then stays. */
export function HoursField({ wrote }: { wrote: number }) {
  const [typed, setTyped] = React.useState<string | null>(null);
  return (
    <Field name="hours" label="Hours to put on their record" hint={`They wrote ${wrote}. Change it if that is off.`} className="max-w-80">
      <Input type="number" inputMode="numeric" min={0} max={500} step={1} value={typed ?? String(wrote)} onChange={(e) => setTyped(e.target.value)} required />
    </Field>
  );
}
