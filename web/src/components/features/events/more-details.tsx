"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { useFormState } from "@/components/ui/action-form";

/**
 * The part of a form most people can skip, folded away. It opens by itself when something inside
 * needs fixing; a browser will not point at a field it cannot show, and the form would seem stuck.
 */
export function MoreDetails({ title, hint, fields, defaultOpen, children }: { title: string; hint: string; /** Names of the fields inside, as the action reports them. */ fields: string[]; defaultOpen: boolean; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDetailsElement>(null);
  const errors = useFormState()?.fieldErrors;
  React.useEffect(() => {
    if (ref.current && errors && fields.some((f) => errors[f])) ref.current.open = true;
  }, [errors, fields]);
  return (
    <details
      ref={ref}
      open={defaultOpen}
      onInvalidCapture={() => {
        if (ref.current) ref.current.open = true;
      }}
      className="group rounded-2xl bg-raised/50"
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold">{title}</span>
          <span className="block text-[12px] text-ink-muted">{hint}</span>
        </span>
        <ChevronDown aria-hidden className="size-4 shrink-0 text-ink-muted transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="space-y-4 px-4 pb-4 pt-2">{children}</div>
    </details>
  );
}

/** Goes back to the page the form was opened from once it has saved. */
export function LeaveWhenSaved({ href }: { href: string }) {
  const router = useRouter();
  const saved = !!useFormState()?.ok;
  React.useEffect(() => {
    if (saved) router.push(href);
  }, [saved, router, href]);
  return null;
}
