import { Logo } from "@/components/ui/logo";
import { RouteStrip } from "@/components/marketing/route-strip";

/**
 * Split auth layout: a hatched panel with the pitch on wide screens, form on the right. The form
 * column scrolls on its own and only centres vertically when the viewport is tall enough, so
 * nothing is ever cut off.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <aside className="hatch-soft relative hidden border-r border-line lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div>
          <Logo href="/" height={28} />
        </div>
        <div className="ticks max-w-[30rem] border border-primary/70 bg-canvas p-8 animate-fade-up">
          <div className="eyebrow">IEEE Student Branch of SLIIT</div>
          <h2 className="mt-6 font-display text-[3rem] font-normal leading-[1.02] tracking-[-0.025em]">
            Your student branch,
            <br />
            <em className="brand-text pr-[0.12em] italic">on autopilot.</em>
          </h2>
          <p className="mt-5 text-[15px] leading-relaxed text-ink-secondary">Members verified against the IEEE roster, chapters and teams in one place, and events with a board that stays simple.</p>
          <div className="mt-9 border-t border-line pt-6">
            <RouteStrip compact />
          </div>
        </div>
        <p className="label-mono text-[9.5px] text-ink-muted">Independent of IEEE · IEEE is a trademark of the IEEE</p>
      </aside>

      <main className="flex min-h-dvh flex-col lg:min-h-0">
        <div className="flex items-center border-b border-line px-5 py-4 sm:px-8 lg:hidden">
          <Logo href="/" height={24} />
        </div>
        <div className="flex flex-1 flex-col justify-start px-5 py-8 sm:px-8 [@media(min-height:780px)]:justify-center">
          <div className="mx-auto w-full max-w-[25rem] animate-fade-up">{children}</div>
        </div>
        <p className="px-5 pb-5 text-center text-[11px] text-ink-muted sm:px-8 lg:hidden">Pilott is independent of IEEE. IEEE is a trademark of the Institute of Electrical and Electronics Engineers.</p>
      </main>
    </div>
  );
}
