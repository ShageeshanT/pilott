"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

export type TabItem = { href: string; label: React.ReactNode; count?: number; /** Things waiting there, in the accent colour. */ badge?: number; exact?: boolean; param?: [string, string | null] };

/** Segmented link tabs. Active state follows pathname, or a query param when `param` is given. */
export function LinkTabs({ items, className }: { items: TabItem[]; className?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <nav className={cn("print:hidden scrollbar-thin mb-4 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-raised/60 p-1 light:bg-raised", className)} aria-label="Tabs">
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
              "inline-flex h-8 touch:h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-colors duration-200",
              active ? "bg-line-strong text-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)] light:bg-surface" : "text-ink-secondary hover:text-ink",
            )}
            aria-current={active ? "page" : undefined}
          >
            {item.label}
            {typeof item.count === "number" ? <span className={cn("rounded-full px-1.5 text-[11.5px] leading-[18px] tabular-nums", active ? "bg-canvas/40 light:bg-raised" : "bg-raised light:bg-line")}>{item.count}</span> : null}
            {item.badge ? <span className="rounded-full bg-accent-bg px-1.5 text-[11.5px] font-semibold leading-[18px] tabular-nums text-accent-text">{item.badge}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
