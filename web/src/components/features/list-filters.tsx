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

  const going = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!pending) going.current = null;
  }, [pending]);

  // The list can also change from outside, such as tapping Events in the menu to start over. Then
  // the box follows it, but never while someone is still typing.
  const sent = React.useRef(q);
  React.useEffect(() => {
    if (pending || q === sent.current) return;
    sent.current = q;
    clearTimeout(timer.current);
    setText(q);
  }, [q, pending]);

  const apply = (patch: Record<string, string>) => {
    clearTimeout(timer.current);
    if (patch.q !== undefined) sent.current = patch.q;
    // Start from the live URL, or from the change still on its way there, rather than a render-time
    // snapshot. So two quick changes add up, and a search that fires late never undoes a select.
    const params = new URLSearchParams(going.current ?? window.location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    const qs = params.toString();
    going.current = qs;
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
            className="absolute right-2 top-1/2 flex size-7 touch:right-0.5 touch:size-10 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-raised hover:text-ink"
            aria-label="Clear search"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>
      {selects.map((s) => (
        <div key={s.name} className="w-auto max-sm:min-w-[8.5rem] max-sm:flex-1">
          <FilterSelect filter={s} busy={pending} onPick={(value) => apply({ [s.name]: value })} />
        </div>
      ))}
    </form>
  );
}

/** One drop-down. Like the search box, it follows the address when that changes some other way, such as Back. */
function FilterSelect({ filter, busy, onPick }: { filter: SelectFilter; busy: boolean; onPick: (value: string) => void }) {
  const [value, setValue] = React.useState(filter.value);
  const sent = React.useRef(filter.value);
  React.useEffect(() => {
    if (busy || filter.value === sent.current) return;
    sent.current = filter.value;
    setValue(filter.value);
  }, [filter.value, busy]);

  return (
    <Select
      aria-label={filter.label}
      value={value}
      onChange={(e) => {
        sent.current = e.target.value;
        setValue(e.target.value);
        onPick(e.target.value);
      }}
      className="rounded-full bg-surface pl-4 text-[13px]"
    >
      {filter.options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  );
}
