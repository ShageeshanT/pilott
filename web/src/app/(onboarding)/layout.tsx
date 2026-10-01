import { Logo } from "@/components/ui/logo";

export default function OnboardingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex max-w-xl items-center border-b border-line px-5 pb-4 pt-6">
        <Logo href="/" height={24} />
      </header>
      <main className="mx-auto max-w-xl px-5 pb-16 pt-8">{children}</main>
    </div>
  );
}
