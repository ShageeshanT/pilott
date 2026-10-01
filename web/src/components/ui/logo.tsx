/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { cn } from "@/lib/utils";

const markSizes = { xs: "size-5", sm: "size-7", md: "size-9", lg: "size-12", xl: "size-16" } as const;

// Trimmed brand asset: public/brand/pilott-logo.png is 533×180.
const LOGO_RATIO = 533 / 180;

/** The paper-plane mark only (collapsed sidebar, phone header). */
export function LogoMark({ size = "md", className }: { size?: keyof typeof markSizes; className?: string }) {
  return <img src="/brand/pilott-mark.png" alt="" aria-hidden className={cn("shrink-0 select-none object-contain", markSizes[size], className)} draggable={false} />;
}

/**
 * The brand logo, mark and wordmark, straight from the asset. The app is dark, so the white
 * wordmark is the default; `tone="dark"` is the black one for a light plate.
 */
export function Logo({
  className,
  height = 28,
  href,
  tone = "light",
}: {
  className?: string;
  height?: number;
  href?: string;
  tone?: "dark" | "light";
}) {
  const img = (
    <img
      src={tone === "light" ? "/brand/pilott-logo-light.png" : "/brand/pilott-logo.png"}
      alt="Pilott"
      width={Math.round(height * LOGO_RATIO)}
      height={height}
      style={{ height, width: "auto" }}
      className={cn("block shrink-0 select-none", className)}
      draggable={false}
    />
  );
  if (!href) return img;
  return (
    <Link href={href} className="inline-flex shrink-0 items-center" aria-label="Pilott home">
      {img}
    </Link>
  );
}
