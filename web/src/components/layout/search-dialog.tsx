"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CornerDownLeft, FileText, Layers, Loader2, Search, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import type { SearchHit } from "@/app/api/search/route";
import { logoOfChapter } from "@/lib/chapter-logos";
import { ChapterMark } from "@/components/ui/chapter-logo";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Page = { href: string; label: string };
type Row = { key: string; title: string; detail: string | null; href: string; icon: LucideIcon; group: string };

const KINDS: Record<SearchHit["kind"], { icon: LucideIcon; group: string }> = {
  event: { icon: CalendarDays, group: "Events" },
  person: { icon: UserRound, group: "People" },
  team: { icon: UsersRound, group: "Teams" },
  chapter: { icon: Layers, group: "Chapters" },
};

type Found = { q: string; hits: SearchHit[]; failed: boolean };

/** The search box: pages, events, people, teams and chapters. Opens with a click or Ctrl/Cmd + K. */
export function SearchButton({ branchSlug, pages, wide, shortcut, className }: { branchSlug: string; pages: Page[]; wide?: boolean; shortcut?: boolean; className?: string }) {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    // Only one of the two buttons on a page listens, or both boxes would open.
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label="Search"
        title="Search"
        className={cn(
          "inline-flex shrink-0 items-center text-ink-secondary transition-colors hover:text-ink",
          wide ? "h-9 touch:h-11 gap-2.5 rounded-full bg-raised/70 px-3.5 text-[13.5px] shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-raised light:bg-surface" : "size-10 justify-center rounded-full hover:bg-raised touch:size-11",
          className,
        )}
      >
        <Search className="size-[18px] shrink-0" strokeWidth={1.75} />
        {wide ? <span className="flex-1 text-left">Search</span> : null}
        {wide ? <kbd className="font-sans text-[11.5px] text-ink-muted">Ctrl K</kbd> : null}
      </DialogTrigger>
      <DialogContent title="Search" size="lg" className="top-[8vh] translate-y-0 max-sm:top-3 max-sm:max-h-[calc(100dvh-1.5rem)]">
        {/* Mounted only while open, so every search starts empty. */}
        <SearchBox branchSlug={branchSlug} pages={pages} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function SearchBox({ branchSlug, pages, onDone }: { branchSlug: string; pages: Page[]; onDone: () => void }) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [found, setFound] = React.useState<Found>({ q: "", hits: [], failed: false });
  const [picked, setPicked] = React.useState(0);
  const term = q.trim();
  const long = term.length >= 2;

  React.useEffect(() => {
    if (!long) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?branch=${encodeURIComponent(branchSlug)}&q=${encodeURIComponent(term)}`, { signal: stop.signal });
        if (!res.ok) throw new Error(String(res.status));
        const { hits } = (await res.json()) as { hits: SearchHit[] };
        setFound({ q: term, hits, failed: false });
      } catch {
        if (!stop.signal.aborted) setFound({ q: term, hits: [], failed: true });
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [term, long, branchSlug]);

  const low = term.toLowerCase();
  const pageRows: Row[] = pages
    .filter((p) => !low || p.label.toLowerCase().includes(low))
    .map((p) => ({ key: `page-${p.href}`, title: p.label, detail: null, href: p.href, icon: FileText, group: "Pages" }));
  const hitRows: Row[] = long ? found.hits.map((h) => ({ key: `${h.kind}-${h.id}`, title: h.title, detail: h.detail, href: h.href, ...KINDS[h.kind] })) : [];
  const rows = [...pageRows, ...hitRows];
  const at = Math.min(picked, Math.max(0, rows.length - 1));
  const waiting = long && found.q !== term;

  const go = (href: string) => {
    onDone();
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!rows.length) return;
      const next = (at + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length;
      setPicked(next);
      document.getElementById(`search-row-${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && rows[at]) {
      e.preventDefault();
      go(rows[at].href);
    }
  };

  return (
    <div>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-muted" />
        <input
          autoFocus
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPicked(0);
          }}
          onKeyDown={onKeyDown}
          maxLength={80}
          placeholder="Find an event, a person, a team or a page"
          aria-label="Search this branch"
          role="combobox"
          aria-expanded={rows.length > 0}
          aria-controls="search-results"
          aria-activedescendant={rows.length ? `search-row-${at}` : undefined}
          autoComplete="off"
          enterKeyHint="go"
          className="h-12 w-full rounded-[var(--radius-control)] bg-raised pl-11 pr-11 text-[16px] text-ink placeholder:text-ink-muted focus:outline-none focus:ring-[3px] focus:ring-primary/25 [&::-webkit-search-cancel-button]:hidden"
        />
        {waiting ? <Loader2 aria-hidden className="absolute right-3.5 top-1/2 size-[18px] -translate-y-1/2 animate-spin text-ink-muted" /> : null}
      </div>

      <div id="search-results" role="listbox" aria-label="Results" className="mt-3">
        {rows.map((row, i) => (
          <React.Fragment key={row.key}>
            {i === 0 || rows[i - 1].group !== row.group ? (
              <p role="presentation" className="caption px-3 pb-1 pt-3 text-ink-muted first:pt-0">
                {row.group}
              </p>
            ) : null}
            <button
              type="button"
              id={`search-row-${i}`}
              role="option"
              aria-selected={i === at}
              tabIndex={-1}
              onClick={() => go(row.href)}
              onPointerMove={() => setPicked(i)}
              className={cn("flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left", i === at && "bg-raised")}
            >
              {row.group === "Chapters" && logoOfChapter(row.title) ? <span className="flex w-24 shrink-0"><ChapterMark name={row.title} /></span> : <row.icon className="size-[18px] shrink-0 text-ink-muted" strokeWidth={1.75} />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{row.title}</span>
                {row.detail ? <span className="block truncate text-[12.5px] text-ink-muted">{row.detail}</span> : null}
              </span>
              {i === at ? <CornerDownLeft aria-hidden className="size-4 shrink-0 text-ink-muted" /> : null}
            </button>
          </React.Fragment>
        ))}
      </div>

      <div role="status" className="text-[13px] text-ink-secondary">
        {long && !waiting && found.failed ? <p className="px-3 py-4">Search needs a connection. Check yours and type again.</p> : null}
        {long && !waiting && !found.failed && !rows.length ? <p className="px-3 py-4">Nothing found for &ldquo;{term}&rdquo;.</p> : null}
      </div>
    </div>
  );
}
