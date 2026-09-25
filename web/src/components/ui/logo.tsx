/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { cn } from "@/lib/utils";

const markSizes = { xs: "size-5", sm: "size-7", md: "size-9", lg: "size-12", xl: "size-16" } as const;

/** The paper-plane mark only. */
export function LogoMark({ size = "md", className }: { size?: keyof typeof markSizes; className?: string }) {
  return <img src="/brand/pilott-mark.png" alt="" aria-hidden className={cn("shrink-0 select-none object-contain", markSizes[size], className)} draggable={false} />;
}

/** Mark + wordmark, as in the brand asset. */
export function Logo({ className, height = 26, href }: { className?: string; height?: number; href?: string }) {
  const img = <img src="/brand/pilott-logo.png" alt="Pilott" style={{ height }} className={cn("w-auto select-none object-contain", className)} draggable={false} />;
  if (href) {
    return (
      <Link href={href} className="inline-flex items-center" aria-label="Pilott home">
        {img}
      </Link>
    );
  }
  return img;
}

/** Compact lockup: mark + wordmark set in the display font. Used in the sidebar and headers. */
export function LogoLockup({ href = "/", className, textClassName }: { href?: string; className?: string; textClassName?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-1.5", className)} aria-label="Pilott home">
      <LogoMark size="sm" />
      <span className={cn("font-display text-[1.2rem] font-bold tracking-[-0.03em] text-ink", textClassName)}>Pilott</span>
    </Link>
  );
}
