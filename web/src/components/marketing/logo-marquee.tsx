/* eslint-disable @next/next/no-img-element */
import { BRANCH_LOGO, CHAPTER_LOGOS } from "@/lib/chapter-logos";
import { cn } from "@/lib/utils";

const LOGOS = [BRANCH_LOGO, ...Object.values(CHAPTER_LOGOS)];

/**
 * The official logos of the branch and its chapters, drifting past and pausing under the pointer.
 * They keep their own colours, so they run on a white band in both looks. Pure CSS animation.
 */
export function LogoMarquee({ className }: { className?: string }) {
  const track = [...LOGOS, ...LOGOS];
  return (
    <div className={cn("overflow-hidden rounded-[28px] bg-plate py-7 light:bg-surface md:py-9", className)}>
      <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
        <div className="flex w-max animate-marquee items-center gap-12 pr-12 hover:[animation-play-state:paused] md:gap-16 md:pr-16">
          {track.map((l, i) => (
            <img
              key={`${l.full.src}-${i}`}
              src={l.full.src}
              width={l.full.width}
              height={l.full.height}
              alt={i < LOGOS.length ? l.alt : ""}
              aria-hidden={i >= LOGOS.length}
              className="h-11 w-auto max-w-none shrink-0 select-none md:h-14"
              draggable={false}
              loading="lazy"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
