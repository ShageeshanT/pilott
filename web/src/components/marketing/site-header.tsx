"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "#capabilities", label: "What it does" },
  { href: "#structure", label: "Structure" },
  { href: "#how", label: "How it works" },
  { href: "#roles", label: "Roles" },
];

/** Transparent and white over the dark hero; a light glass bar once the hero has scrolled away. */
export function SiteHeader() {
  const [light, setLight] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    const onScroll = () => {
      const hero = document.getElementById("hero");
      const limit = hero ? hero.offsetHeight - 72 : 480;
      setLight(window.scrollY > limit);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const onDark = !light && !open;

  return (
    <header className={cn("fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow,backdrop-filter] duration-300", light || open ? "glass border-b border-line/70 shadow-[var(--shadow-card)]" : "bg-transparent")}>
      <div className="mx-auto flex h-[72px] max-w-6xl items-center gap-6 px-5 sm:px-8">
        {/* Both versions of the logo are stacked and cross-fade as the header changes tone. */}
        <Link href="/" className="relative inline-flex shrink-0" aria-label="Pilott home">
          <Logo height={30} className={cn("transition-opacity duration-300", onDark ? "opacity-0" : "opacity-100")} />
          <Logo height={30} tone="light" className={cn("absolute left-0 top-0 transition-opacity duration-300", onDark ? "opacity-100" : "opacity-0")} />
        </Link>
        <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 md:flex" aria-label="Site">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className={cn("rounded-full px-3.5 py-2 text-[15px] font-medium transition-colors", onDark ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-ink-secondary hover:bg-hover hover:text-ink")}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-3 md:flex">
          <Link href="/login" className={cn("text-[15px] font-medium transition-colors", onDark ? "text-white/80 hover:text-white" : "text-ink-secondary hover:text-ink")}>
            Sign in
          </Link>
          <Link href="/signup" className={cn("inline-flex h-11 items-center gap-2 rounded-xl px-5 text-[15px] font-semibold transition-all", onDark ? "bg-primary text-white hover:bg-primary-hover" : "bg-ink text-white hover:bg-zinc-800")}>
            Get started <ArrowRight className="size-4" />
          </Link>
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} className={cn("ml-auto rounded-xl p-2 md:hidden", onDark ? "text-white" : "text-ink")} aria-label="Menu">
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open ? (
        <div className="px-5 pb-5 pt-1 md:hidden animate-fade-in">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-secondary hover:bg-hover">
              {l.label}
            </a>
          ))}
          <div className="mt-3 flex gap-2">
            <Link href="/login" className="flex h-11 flex-1 items-center justify-center rounded-xl border border-line bg-surface text-sm font-semibold">
              Sign in
            </Link>
            <Link href="/signup" className="flex h-11 flex-1 items-center justify-center rounded-xl bg-ink text-sm font-semibold text-white">
              Get started
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
