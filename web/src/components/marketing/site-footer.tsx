import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BranchLogo } from "@/components/ui/chapter-logo";
import { Logo } from "@/components/ui/logo";

export function SiteFooter() {
  return (
    <footer className="px-4 sm:px-6">
      <div className="mx-auto max-w-[78rem] border-t border-line">
        <div className="grid grid-cols-2 gap-10 py-14 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="col-span-full lg:col-span-1">
            <Logo height={28} />
            <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-ink-secondary">The calm way to run an IEEE student branch. Built for the IEEE Student Branch of SLIIT, Malabe.</p>
            <BranchLogo plate="mt-5" className="h-7" />
          </div>
          <FooterCol
            title="Product"
            links={[
              ["/#how", "How it works"],
              ["/#structure", "Structure"],
              ["/#roles", "Roles"],
              ["/#profiles", "Profiles"],
            ]}
          />
          <FooterCol
            title="Account"
            links={[
              ["/login", "Sign in"],
              ["/signup", "Create account"],
            ]}
          />
          <FooterCol
            title="Legal"
            links={[
              ["/privacy", "Privacy"],
              ["/terms", "Terms"],
            ]}
          />
        </div>
        <div className="flex flex-col gap-2 border-t border-line py-6 text-[12.5px] text-ink-muted md:flex-row md:items-center md:justify-between">
          <span>© 2026 Pilott</span>
          <span>Independent of IEEE · IEEE is a trademark of the Institute of Electrical and Electronics Engineers</span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <div className="text-[13px] font-medium text-ink-muted">{title}</div>
      <ul className="mt-4 space-y-2.5">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="group inline-flex items-center gap-1 text-[14px] font-medium text-ink-secondary transition-colors hover:text-ink">
              {label}
              <ArrowUpRight className="size-3.5 -translate-x-1 opacity-0 transition-[opacity,transform] duration-300 ease-[var(--ease-glide)] group-hover:translate-x-0 group-hover:opacity-100" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
