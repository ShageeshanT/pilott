"use client";

import * as React from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#structure", label: "Structure" },
  { href: "/#roles", label: "Roles" },
  { href: "/#profiles", label: "Profiles" },
];

/** Logo, the sections and the two ways in. Clear over the page, frosted once it scrolls. */
export function SiteHeader() {
  const [scrolled, setScrolled] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={cn("fixed inset-x-0 top-0 z-40 px-4 transition-[background-color,backdrop-filter] duration-300 sm:px-6", scrolled || open ? "glass" : "bg-transparent")}>
      <div className="mx-auto flex h-[72px] max-w-[78rem] items-center gap-6">
        <Logo href="/" height={28} />
        <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Site">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="rounded-full px-3.5 py-2 text-[14px] font-medium text-ink-secondary transition-colors duration-200 hover:bg-surface hover:text-ink">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-2 lg:flex">
          <ThemeToggle />
          <ButtonLink href="/login" variant="outline" size="lg">
            Sign in
          </ButtonLink>
          <ButtonLink href="/signup" variant="gradient" size="lg">
            Get started <ArrowRight />
          </ButtonLink>
        </div>
        <ThemeToggle className="ml-auto lg:hidden" />
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex size-10 items-center justify-center rounded-full bg-surface text-ink lg:hidden" aria-label="Menu" aria-expanded={open}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open ? (
        <div className="pb-5 lg:hidden animate-fade-in">
          <div className="rounded-3xl bg-surface p-2">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 text-[15px] font-medium text-ink-secondary hover:bg-raised hover:text-ink">
                {l.label}
              </a>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <ButtonLink href="/login" variant="outline" size="lg" className="flex-1">
              Sign in
            </ButtonLink>
            <ButtonLink href="/signup" variant="gradient" size="lg" className="flex-1">
              Get started
            </ButtonLink>
          </div>
        </div>
      ) : null}
    </header>
  );
}
