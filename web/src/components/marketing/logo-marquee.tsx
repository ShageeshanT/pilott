/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

const LOGOS: { src: string; alt: string; h: string }[] = [
  { src: "/logos/sb.png", alt: "SLIIT IEEE Student Branch", h: "h-8 md:h-9" },
  { src: "/logos/cs.png", alt: "IEEE Computer Society SLIIT Student Branch Chapter", h: "h-10 md:h-11" },
  { src: "/logos/ras.png", alt: "IEEE Robotics and Automation Society SLIIT Student Branch Chapter", h: "h-8 md:h-9" },
  { src: "/logos/wie.png", alt: "IEEE Women in Engineering SLIIT Affinity Group", h: "h-8 md:h-9" },
  { src: "/logos/pes.png", alt: "IEEE Power and Energy Society SLIIT Student Branch Chapter", h: "h-8 md:h-9" },
  { src: "/logos/ias.png", alt: "IEEE Industry Applications Society SLIIT Student Branch Chapter", h: "h-8 md:h-9" },
  { src: "/logos/embs.png", alt: "IEEE Engineering in Medicine and Biology Society SLIIT Student Branch Chapter", h: "h-8 md:h-9" },
];

/**
 * Infinite, pause-on-hover carousel of the branch and chapter logos. Pure CSS animation.
 * The artwork was drawn for white paper, so on the dark page it is shown as light line art
 * and on the light page as it is, in grey.
 */
export function LogoMarquee({ className }: { className?: string }) {
  const track = [...LOGOS, ...LOGOS];
  return (
    <div className={cn("relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]", className)}>
      <div className="flex w-max animate-marquee items-center gap-12 pr-12 hover:[animation-play-state:paused] md:gap-16 md:pr-16">
        {track.map((l, i) => (
          <img key={`${l.src}-${i}`} src={l.src} alt={i < LOGOS.length ? l.alt : ""} aria-hidden={i >= LOGOS.length} className={cn("w-auto shrink-0 select-none object-contain opacity-55 transition-opacity duration-300 [filter:grayscale(1)_invert(1)_brightness(1.3)] light:[filter:grayscale(1)] hover:opacity-90", l.h)} draggable={false} loading="lazy" />
        ))}
      </div>
    </div>
  );
}
