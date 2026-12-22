/* eslint-disable @next/next/no-img-element */
import * as React from "react";
import { BranchLogo } from "@/components/ui/chapter-logo";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme";
import { cn } from "@/lib/utils";

/**
 * One card for everything before Home: signing in, signing up, the emailed code or link, and the
 * first step of a new account. The page is locked to the window. The card's own column scrolls only
 * when a screen is too short for its form, so nothing is ever cut off.
 */
export function AuthCard({ top, children }: { top?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="shell-bg flex h-dvh flex-col overflow-hidden lg:items-center lg:justify-center lg:gap-3 lg:p-4">
      <div className="page-bg relative flex min-h-0 w-full flex-1 flex-col overflow-hidden lg:max-h-[52rem] lg:max-w-[88rem] lg:flex-row lg:rounded-[32px] lg:border lg:border-line lg:shadow-[var(--shadow-pop)]">
        <Picture />
        <ThemeToggle className="absolute right-3 top-3 z-20 max-lg:text-ink" />
        <main className="scrollbar-thin relative z-10 flex min-h-0 min-w-0 flex-col overflow-y-auto lg:flex-1">
          <div className="m-auto w-full max-w-[27rem] px-5 pb-5 pt-2 short:pb-3.5 sm:px-6 low:max-w-[46rem] lg:px-7 lg:pt-5">
            {top}
            {children}
          </div>
          <p className="px-5 pb-3 text-center text-[11.5px] text-ink-muted short:hidden lg:hidden">Pilott is independent of IEEE.</p>
        </main>
      </div>
      <p className="hidden shrink-0 text-center text-[11.5px] text-ink-muted lg:block">Pilott is independent of IEEE. IEEE is a trademark of the Institute of Electrical and Electronics Engineers.</p>
    </div>
  );
}

/**
 * The paper plane over folded cloth: a panel beside the form on wide screens. On phones it fills
 * whatever height the form leaves over, and steps aside when that is only enough for the logo.
 */
function Picture() {
  const paper = (theme: "dark" | "light", show: string) => (
    <img
      src={`/art/flight-${theme}-1024.webp`}
      srcSet={`/art/flight-${theme}-640.webp 640w, /art/flight-${theme}-1024.webp 1024w`}
      sizes="(min-width: 1024px) 38rem, 100vw"
      alt=""
      aria-hidden
      // Lazy, so the picture of the theme that is not showing is never fetched.
      loading="lazy"
      draggable={false}
      className={cn("absolute inset-0 size-full select-none object-cover object-[50%_44%] lg:object-[50%_30%]", show)}
    />
  );
  return (
    <aside className="relative min-h-[3.75rem] flex-1 overflow-hidden [container-type:size] lg:m-2.5 lg:w-[47%] lg:flex-none lg:rounded-[24px]">
      <div className="absolute inset-0 hidden animate-fade-in bg-raised [@container(min-height:9rem)]:block">
        {paper("dark", "light:hidden")}
        {paper("light", "hidden light:block")}
        <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#3a3533]/70 to-transparent light:from-[#fbf6f0]/80" />
        {/* The form comes up over the picture like a sheet. */}
        <div className="absolute inset-x-0 -bottom-px h-7 rounded-t-[28px] bg-canvas lg:hidden" />
      </div>
      <div className="absolute left-5 top-3.5 lg:left-7 lg:top-6">
        <Logo href="/" height={26} />
      </div>
      <p className="absolute left-7 top-[5.25rem] hidden max-w-[17rem] text-[2rem] font-semibold leading-[1.08] tracking-[-0.03em] text-ink lg:block">Your student branch, on autopilot.</p>
      <BranchLogo plate="absolute bottom-6 left-7 hidden lg:inline-flex" className="h-8" />
      <BranchLogo plate="absolute left-5 top-14 hidden px-2.5 py-1.5 lg:!hidden [@container(min-height:10rem)]:inline-flex" className="h-5" />
    </aside>
  );
}
