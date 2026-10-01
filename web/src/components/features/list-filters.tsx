"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type SelectFilter = { name: string; label: string; value: string; options: { value: string; label: string }[] };

/**
 * Search box (and optional selects) that filter a server-rendered list as you type. Each change
 * rewrites the query string with router.replace, so paging, sharing the URL and the back button
 * keep working. No submit button.
 */
export function ListFilters({ q, placeholder, selects = [], className }: { q: string; placeholder: string; selects?: SelectFilter[]; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [text, setText] = React.useState(q);
  const [pending, startTransition] = React.useTransition();
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  React.useEffect(() => () => clearTimeout(timer.current), []);

  const apply = (patch: Record<string, string>) => {
    clearTimeout(timer.current);
    // Start from the live URL rather than a render-time snapshot, so a search that fires late
    // never undoes a select that changed in the meantime.
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  const onText = (value: string) => {
    setText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => apply({ q: value.trim() }), 250);
  };

  return (
    <form
      role="search"
      className={cn("mb-3 flex flex-wrap items-center gap-2", className)}
      onSubmit={(e) => {
        e.preventDefault();
        apply({ q: text.trim() });
      }}
    >
      <div className="relative min-w-52 flex-1">
        {pending ? (
          <Loader2 className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 animate-spin text-ink-muted" />
        ) : (
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
        )}
        <Input
          value={text}
          onChange={(e) => onText(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          className="rounded-full bg-surface pl-11 pr-10"
        />
        {text ? (
          <button
            type="button"
            onClick={() => {
              setText("");
              apply({ q: "" });
            }}
            className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-raised hover:text-ink"
            aria-label="Clear search"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>
      {selects.map((s) => (
        <div key={s.name} className="w-auto">
          <Select aria-label={s.label} defaultValue={s.value} onChange={(e) => apply({ [s.name]: e.target.value })} className="rounded-full bg-surface pl-4 text-[13px]">
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
      ))}
    </form>
  );
}
