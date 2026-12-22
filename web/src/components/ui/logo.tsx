/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { cn } from "@/lib/utils";

const markSizes = { xs: "size-5", sm: "size-7", md: "size-9", lg: "size-12", xl: "size-16" } as const;

// Trimmed brand asset: public/brand/pilott-logo.webp is 533×180.
const LOGO_RATIO = 533 / 180;

/** The paper-plane mark only (collapsed sidebar, phone header). */
export function LogoMark({ size = "md", className }: { size?: keyof typeof markSizes; className?: string }) {
  return <img src="/brand/pilott-mark.webp" alt="" aria-hidden className={cn("shrink-0 select-none object-contain", markSizes[size], className)} draggable={false} />;
}

/**
 * The brand logo, mark and wordmark, straight from the asset. By default it follows the theme:
 * the white wordmark on the dark look, the black one on the light look. `tone="light"` pins the
 * white wordmark (for a panel that is always dark), `tone="dark"` the black one.
 */
export function Logo({
  className,
  height = 28,
  href,
  tone = "auto",
}: {
  className?: string;
  height?: number;
  href?: string;
  tone?: "auto" | "dark" | "light";
}) {
  const image = (src: string, show: string, label = "Pilott") => (
    <img src={src} alt={label} aria-hidden={label ? undefined : true} width={Math.round(height * LOGO_RATIO)} height={height} style={{ height, width: "auto" }} className={cn("shrink-0 select-none", show, className)} draggable={false} />
  );
  const img =
    tone === "auto" ? (
      <>
        {image("/brand/pilott-logo-light.webp", "block light:hidden")}
        {image("/brand/pilott-logo.webp", "hidden light:block", "")}
      </>
    ) : (
      image(tone === "light" ? "/brand/pilott-logo-light.webp" : "/brand/pilott-logo.webp", "block")
    );
  if (!href) return img;
  return (
    <Link href={href} className="inline-flex min-h-9 shrink-0 items-center touch:min-h-11" aria-label="Pilott home">
      {img}
    </Link>
  );
}
