"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { useFieldProps } from "@/components/ui/field-context";
import { cn, fullName } from "@/lib/utils";

export type PersonPick = {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  avatarUrl?: string | null;
};

function haystack(p: PersonPick) {
  return `${p.firstName} ${p.lastName} ${p.email ?? ""}`.toLowerCase();
}

/**
 * Searchable person list for forms. Writes the chosen id to a hidden input named from Field
 * (or `name`). Optional picks can be cleared back to `emptyLabel`.
 */
export function PersonPicker({
  people,
  defaultValue = "",
  emptyLabel = "Choose a person",
  required,
  name,
  showEmail = true,
  compact,
}: {
  people: PersonPick[];
  defaultValue?: string;
  emptyLabel?: string;
  required?: boolean;
  name?: string;
  showEmail?: boolean;
  compact?: boolean;
}) {
  const field = useFieldProps({ name });
  const [q, setQ] = React.useState("");
  const [selected, setSelected] = React.useState(defaultValue);
  const [open, setOpen] = React.useState(!compact);
  const chosen = people.find((p) => p.id === selected);
  const query = q.trim().toLowerCase();
  const filtered = query ? people.filter((p) => haystack(p).includes(query)) : people;
  const showList = !compact || open;

  React.useEffect(() => {
    if (selected && !people.some((p) => p.id === selected)) setSelected("");
  }, [people, selected]);

  function pick(id: string) {
    setSelected(id);
    setQ("");
    if (compact) setOpen(false);
  }

  return (
    <div
      className={cn("min-w-0", compact && "relative w-full")}
      onBlur={(e) => {
        if (compact && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <input type="hidden" name={field.name} id={field.id} value={selected} required={required} aria-invalid={field["aria-invalid"]} />
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-muted" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => compact && setOpen(true)}
          placeholder={chosen ? fullName(chosen) : "Search people"}
          autoComplete="off"
          className={cn(
            "w-full rounded-[var(--radius-control)] border border-transparent bg-raised pl-9 pr-9 text-[13.5px] text-ink placeholder:text-ink-muted transition-[border-color,box-shadow,background-color] duration-200 hover:bg-line-strong/70 focus:border-primary focus:bg-raised focus:outline-none focus:ring-[3px] focus:ring-primary/25 light:border-line-strong light:bg-surface light:hover:border-ink-muted light:hover:bg-surface",
            compact ? "h-8 text-[12px]" : "h-10",
          )}
        />
        {q || chosen ? (
          <button
            type="button"
            onClick={() => {
              setQ("");
              if (!q) pick("");
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-muted hover:bg-line-strong hover:text-ink"
            aria-label={q ? "Clear search" : "Clear person"}
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>
      {showList ? (
      <div
        className={cn(
          "scrollbar-thin overflow-y-auto rounded-2xl bg-canvas/60 p-1",
          compact ? "absolute z-20 mt-1 max-h-48 w-full min-w-0 border border-line-strong bg-surface shadow-lg" : "mt-1.5 max-h-48",
        )}
      >
        {!required ? (
          <button
            type="button"
            onClick={() => pick("")}
            className={cn(
              "flex w-full rounded-[var(--radius-control)] px-2.5 py-2 text-left text-sm text-ink-muted hover:bg-hover",
              !selected && "bg-hover font-medium text-ink",
            )}
          >
            {emptyLabel}
          </button>
        ) : null}
        {filtered.length ? (
          filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => pick(p.id)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-left hover:bg-hover",
                selected === p.id && "bg-primary-bg",
              )}
            >
              <Avatar user={p} size="xs" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{fullName(p)}</span>
                {showEmail && p.email ? <span className="block truncate text-xs text-ink-muted">{p.email}</span> : null}
              </span>
            </button>
          ))
        ) : (
          <p className="px-2 py-4 text-center text-sm text-ink-muted">{people.length ? `No one matches “${q.trim()}”.` : "No people to choose."}</p>
        )}
      </div>
      ) : null}
    </div>
  );
}
