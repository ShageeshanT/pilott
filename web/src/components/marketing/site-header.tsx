"use client";

import * as React from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#structure", label: "Structure" },
  { href: "#roles", label: "Roles" },
  { href: "#profiles", label: "Profiles" },
];

/** One ruled bar: logo, where you are, the sections, and the two ways in. Frosts once the page scrolls. */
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
    <header className={cn("fixed inset-x-0 top-0 z-40 border-b border-line px-3 transition-[background-color,backdrop-filter] duration-300 sm:px-6", scrolled || open ? "glass" : "bg-canvas")}>
      <div className="mx-auto flex h-16 max-w-[86rem] items-stretch px-4 sm:px-10">
        <Logo href="/" height={26} />
        <div className="ml-6 hidden items-center border-l border-line pl-6 lg:flex">
          <span className="label-mono text-primary-text">SLIIT Student Branch</span>
        </div>
        <nav className="ml-8 hidden items-center gap-7 md:flex" aria-label="Site">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="label-mono group relative py-2 text-[11px] text-ink-secondary transition-colors duration-200 hover:text-ink">
              {l.label}
              <span aria-hidden className="absolute inset-x-0 -bottom-px h-px origin-left scale-x-0 bg-primary-text transition-transform duration-300 ease-[var(--ease-glide)] group-hover:scale-x-100" />
            </a>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <ButtonLink href="/login" variant="outline" size="lg">
            Sign in
          </ButtonLink>
          <ButtonLink href="/signup" variant="gradient" size="lg">
            Get started <ArrowRight />
          </ButtonLink>
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} className="ml-auto self-center rounded-md p-2 text-ink md:hidden" aria-label="Menu" aria-expanded={open}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open ? (
        <div className="-mx-3 border-t border-line px-7 pb-5 pt-2 md:hidden animate-fade-in">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="label-mono block border-b border-line py-3.5 text-[11px] text-ink-secondary">
              {l.label}
            </a>
          ))}
          <div className="mt-4 flex gap-2">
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
