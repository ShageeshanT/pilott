import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <div className="hatch-soft flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="ticks w-full max-w-md border border-primary/70 bg-canvas p-7 sm:p-9 animate-fade-up">
        <div>
          <Logo href="/" height={24} />
        </div>
        <div className="eyebrow mt-9">Error 404</div>
        <h1 className="mt-4 text-[2.6rem]">
          Off the <em className="brand-text pr-1 italic">route.</em>
        </h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-ink-secondary">That page does not exist, or it is not yours to open.</p>
        <ButtonLink href="/" variant="gradient" size="lg" className="mt-7">
          Back to home <ArrowRight />
        </ButtonLink>
      </div>
    </div>
  );
}
