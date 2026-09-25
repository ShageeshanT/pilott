"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

export type TabItem = { href: string; label: React.ReactNode; count?: number; exact?: boolean; param?: [string, string | null] };

/** Segmented, pill-style link tabs. Active state follows pathname, or a query param when `param` is given. */
export function LinkTabs({ items, className }: { items: TabItem[]; className?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <nav className={cn("scrollbar-thin mb-4 flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-full border border-line bg-surface p-0.5 shadow-[var(--shadow-card)]", className)} aria-label="Tabs">
      {items.map((item) => {
        let active: boolean;
        if (item.param) {
          const [key, value] = item.param;
          active = (params.get(key) ?? null) === value;
        } else {
          const path = item.href.split("?")[0];
          active = item.exact ? pathname === path : pathname === path || pathname.startsWith(`${path}/`);
        }
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12.5px] font-semibold transition-all",
              active ? "bg-ink text-white shadow-sm" : "text-ink-secondary hover:bg-hover hover:text-ink",
            )}
            aria-current={active ? "page" : undefined}
          >
            {item.label}
            {typeof item.count === "number" ? <span className={cn("rounded-full px-1.5 text-[10.5px]", active ? "bg-white/20" : "bg-hover")}>{item.count}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
