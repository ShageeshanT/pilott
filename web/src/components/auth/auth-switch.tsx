"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const SIDES = [
  { href: "/login", label: "Sign in" },
  { href: "/signup", label: "Create account" },
];

/**
 * Sign in and create account are two sides of one card. It lives in the layout, so the pill slides
 * across when the side changes. The other steps (a code, a new password) do not show it.
 */
export function AuthSwitch() {
  const path = usePathname();
  const at = SIDES.findIndex((s) => s.href === path);
  if (at < 0) return null;
  return (
    <nav aria-label="Sign in or create an account" className="relative mb-5 grid grid-cols-2 low:mb-2.5 rounded-full border border-line bg-raised/60 p-1 short:mb-3.5 light:bg-raised">
      <span aria-hidden className={cn("absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-ink/15 shadow-[var(--shadow-card)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] light:bg-surface", at === 1 && "translate-x-full")} />
      {SIDES.map((s, i) => (
        <Link key={s.href} href={s.href} aria-current={i === at ? "page" : undefined} className={cn("relative flex h-9 items-center justify-center rounded-full text-[13.5px] font-medium transition-colors touch:h-10", i === at ? "text-ink" : "text-ink-secondary hover:text-ink")}>
          {s.label}
        </Link>
      ))}
    </nav>
  );
}
