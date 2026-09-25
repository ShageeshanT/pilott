import { Logo } from "@/components/ui/logo";
import { Silk } from "@/components/marketing/silk";

/**
 * Split auth layout: silk panel on wide screens, form on the right. The form column scrolls on its
 * own and only centres vertically when the viewport is tall enough, so nothing is ever cut off.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh bg-surface lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-[#090c17] text-white lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="absolute inset-0 [mask-image:linear-gradient(180deg,black_40%,transparent)]">
          <Silk speed={2.2} rotation={0.9} noise={0.4} />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090c17] via-[#090c17]/40 to-transparent" />
        <div className="relative">
          <Logo href="/" tone="light" height={30} />
        </div>
        <div className="relative max-w-sm">
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/50">IEEE Student Branch of SLIIT</div>
          <h2 className="mt-4 font-display text-[2.4rem] font-bold leading-[1.05] tracking-[-0.02em] text-white">Your student branch, on autopilot.</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-white/65">Members verified against the IEEE roster, chapters and teams in one place, and events with a board that stays simple.</p>
        </div>
        <p className="relative font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">Independent of IEEE · IEEE is a trademark of the IEEE</p>
      </aside>

      <main className="flex min-h-dvh flex-col lg:min-h-0">
        <div className="flex items-center px-5 pt-5 sm:px-8 lg:hidden">
          <Logo href="/" height={26} />
        </div>
        <div className="flex flex-1 flex-col justify-start px-5 py-8 sm:px-8 [@media(min-height:780px)]:justify-center">
          <div className="mx-auto w-full max-w-[25rem] animate-fade-up">{children}</div>
        </div>
        <p className="px-5 pb-5 text-center text-[11px] text-ink-muted sm:px-8 lg:hidden">Pilott is independent of IEEE. IEEE is a trademark of the Institute of Electrical and Electronics Engineers.</p>
      </main>
    </div>
  );
}
