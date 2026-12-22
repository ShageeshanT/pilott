/* eslint-disable @next/next/no-img-element */
import { BRANCH_LOGO, logoOfChapter, type OfficialLogo } from "@/lib/chapter-logos";
import { chapterShort, cn } from "@/lib/utils";

const SIZES = {
  xs: { plate: "h-6 rounded-md px-1", mark: "h-[18px]" },
  sm: { plate: "h-8 rounded-lg px-1.5", mark: "h-6" },
  md: { plate: "h-10 rounded-xl px-2", mark: "h-7" },
} as const;
type Size = keyof typeof SIZES;

/** The society's part of a logo on its white plate. Decorative: the name is always beside it. */
function Mark({ logo, size, title }: { logo: OfficialLogo; size: Size; title?: string }) {
  return (
    <span title={title} className={cn("inline-flex shrink-0 items-center justify-center bg-plate", SIZES[size].plate)}>
      <img src={logo.mark.src} width={logo.mark.width} height={logo.mark.height} alt="" className={cn("w-auto max-w-none select-none", SIZES[size].mark)} draggable={false} loading="lazy" />
    </span>
  );
}

/** One chapter's logo, or nothing when it has none. Goes next to the chapter's name. */
export function ChapterMark({ name, size = "sm" }: { name: string; size?: Size }) {
  const logo = logoOfChapter(name);
  return logo ? <Mark logo={logo} size={size} title={name} /> : null;
}

/**
 * Who runs something, as logos: each chapter's, or the branch's when no chapter does. The names stay
 * for screen readers, and in view for a chapter that has no logo.
 */
export function Organisers({ chapters, size = "sm", branch = "Student Branch", className }: { chapters: string[]; size?: Size; branch?: string; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 flex-wrap items-center gap-1.5", className)}>
      {chapters.length ? (
        chapters.map((name, i) => (
          <span key={name} className="inline-flex min-w-0 items-center">
            {i ? <span className="sr-only"> × </span> : null}
            <ChapterMark name={name} size={size} />
            <span className={logoOfChapter(name) ? "sr-only" : "truncate"}>{chapterShort(name)}</span>
          </span>
        ))
      ) : (
        <>
          <Mark logo={BRANCH_LOGO} size={size} />
          <span className="truncate">{branch}</span>
        </>
      )}
    </span>
  );
}

/** The whole branch logo on its white plate. `className` sets the height of the logo. */
export function BranchLogo({ className, plate }: { className?: string; plate?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-xl bg-plate px-3 py-2", plate)}>
      <img src={BRANCH_LOGO.full.src} width={BRANCH_LOGO.full.width} height={BRANCH_LOGO.full.height} alt={BRANCH_LOGO.alt} className={cn("h-6 w-auto max-w-none select-none", className)} draggable={false} />
    </span>
  );
}

/** The branch's symbol alone, where the whole logo does not fit. */
export function BranchSymbol({ size = "sm" }: { size?: Size }) {
  return <Mark logo={BRANCH_LOGO} size={size} />;
}
