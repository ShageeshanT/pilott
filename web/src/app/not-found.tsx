import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/logo";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-10 text-center">
      <LogoMark size="lg" className="animate-fade-in" />
      <h1 className="mt-8 text-[2.2rem] animate-fade-up">This page took off without you</h1>
      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-ink-secondary animate-fade-up stagger-1">It does not exist, or it is not yours to open.</p>
      <ButtonLink href="/" variant="gradient" size="xl" className="mt-9 w-full max-w-xs animate-fade-up stagger-2">
        Back to home <ArrowRight />
      </ButtonLink>
    </div>
  );
}
