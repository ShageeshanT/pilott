"use client";

import * as React from "react";
import type { FormValues } from "@/lib/form-values";
import { useFormState } from "./action-form";

/**
 * Sends along what an edit form showed when it was opened, so the action can tell a field this
 * person changed from one that only looks old because someone else saved in the meantime. It keeps
 * the first values it got: the page underneath may refresh while the form is open. For a form that
 * goes away once it is saved (a dialog, a page that is left); one that stays uses <StaysOpen>.
 */
export function AsOpened({ values }: { values: FormValues }) {
  const [opened] = React.useState(() => JSON.stringify(values));
  return <input type="hidden" name="was" value={opened} />;
}

/**
 * The fields of an edit form that stays on screen after saving. The save may have kept something a
 * colleague changed, so once the saved values arrive the fields start over from them, together with
 * <AsOpened>. If only one of the two moved on, the old text still in a field would look like this
 * person's own edit and undo the colleague's with the next save. Nothing starts over while the person
 * is typing: then both stay as they were, which the action can still tell apart.
 */
export function StaysOpen({ values, className, children }: { values: FormValues; className?: string; children: React.ReactNode }) {
  const state = useFormState();
  const latest = JSON.stringify(values);
  const [shown, setShown] = React.useState({ values: latest, since: state, typedAt: undefined as typeof state | undefined });
  if (state?.ok && state !== shown.since && state !== shown.typedAt && latest !== shown.values) {
    setShown({ values: latest, since: state, typedAt: undefined });
  }
  return (
    <div className={className} onInput={() => setShown((s) => (s.typedAt === state ? s : { ...s, typedAt: state }))}>
      <React.Fragment key={shown.values}>
        <AsOpened values={values} />
        {children}
      </React.Fragment>
    </div>
  );
}
