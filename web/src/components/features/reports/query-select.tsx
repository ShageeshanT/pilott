"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * A select that lives in the page's address: picking something rewrites ?name=value, so a reload,
 * a shared link and the Back button all keep it. An empty value takes the parameter out.
 */
export function QuerySelect({ name, label, value, options, className }: { name: string; label: string; value: string; options: { value: string; label: string }[]; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = React.useTransition();
  // Shows the new choice at once, and falls back to the address if the page never arrives.
  const [shown, setShown] = React.useOptimistic(value);

  return (
    <div className={cn("max-w-full transition-opacity", pending && "opacity-60", className)} aria-busy={pending}>
      <Select
        aria-label={label}
        value={shown}
        onChange={(e) => {
          const next = e.target.value;
          const params = new URLSearchParams(window.location.search);
          if (next) params.set(name, next);
          else params.delete(name);
          params.delete("page");
          const qs = params.toString();
          startTransition(() => {
            setShown(next);
            router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
          });
        }}
        className="rounded-full bg-surface pl-4 text-[13px]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
