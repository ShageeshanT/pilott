/* eslint-disable @next/next/no-img-element */
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme";

/**
 * Sign-in, sign-up and the email code: the illustration on the left (wide screens), the form on
 * the right. The page is locked to the viewport and never scrolls as a whole; on a very short
 * screen only the form column scrolls, so nothing is ever cut off.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex h-dvh overflow-hidden bg-canvas">
      <aside className="hidden p-3 lg:block lg:w-[48%] lg:max-w-[820px]">
        <div className="relative h-full overflow-hidden rounded-[32px] bg-[#0a0d18]">
          <img src="/brand/auth-hero.webp" alt="" aria-hidden className="absolute inset-0 size-full object-cover object-[50%_40%] animate-fade-in" draggable={false} fetchPriority="high" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#0a0d18] via-[#0a0d18]/70 to-transparent" />
          <div className="absolute left-8 top-8">
            <Logo href="/" height={28} tone="light" />
          </div>
          <div className="absolute inset-x-8 bottom-8 max-w-md">
            <p className="text-[1.9rem] font-semibold leading-[1.1] tracking-[-0.03em] text-white">
              Your student branch, <span className="brand-text">on autopilot.</span>
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-white/70">Members verified against the IEEE roster, chapters and teams in one place.</p>
          </div>
        </div>
      </aside>

      <main className="scrollbar-thin relative flex min-w-0 flex-1 flex-col overflow-y-auto">
        <ThemeToggle className="absolute right-3 top-3" />
        <div className="flex items-center px-5 pt-5 lg:hidden">
          <Logo href="/" height={24} />
        </div>
        <div className="m-auto w-full max-w-[25rem] px-5 py-6 animate-fade-up">{children}</div>
        <p className="px-5 pb-4 text-center text-[11.5px] text-ink-muted">Pilott is independent of IEEE. IEEE is a trademark of the Institute of Electrical and Electronics Engineers.</p>
      </main>
    </div>
  );
}
