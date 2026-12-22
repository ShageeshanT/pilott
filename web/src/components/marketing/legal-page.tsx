import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** Privacy and terms: plain words in one readable column. */
export function LegalPage({ title, intro, updated, children }: { title: string; intro: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="page-bg min-h-dvh">
      <SiteHeader />
      <main className="mx-auto max-w-[44rem] px-4 pb-20 pt-32 sm:px-6 md:pt-40">
        <h1 className="text-[2.1rem] font-semibold leading-[1.1] tracking-[-0.03em] md:text-[2.8rem]">{title}</h1>
        <p className="mt-4 text-[16px] leading-relaxed text-ink-secondary">{intro}</p>
        <p className="mt-3 text-[13px] text-ink-muted">Last updated {updated}</p>
        <div className="mt-12 space-y-10">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-[1.3rem] font-semibold tracking-[-0.02em]">{title}</h2>
      <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-ink-secondary [&_strong]:font-medium [&_strong]:text-ink [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">{children}</div>
    </section>
  );
}

/** Who to write to. CONTACT_EMAIL is shown to everyone, so it is only set on purpose. */
export function Contact() {
  const email = process.env.CONTACT_EMAIL?.trim();
  if (!email) return <>the ExCom of your student branch</>;
  return (
    <a href={`mailto:${email}`} className="font-medium text-primary-text underline-offset-4 hover:underline">
      {email}
    </a>
  );
}
