import { Logo } from "@/components/ui/logo";

export default function OnboardingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex max-w-xl items-center px-5 pb-2 pt-6">
        <Logo href="/" height={26} />
      </header>
      <main className="mx-auto max-w-xl px-5 pb-16 pt-4">{children}</main>
    </div>
  );
}
