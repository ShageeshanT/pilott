import { ButtonLink } from "./button";

/** Footer under a paged table: count on the left, previous / next on the right. */
export function Pager({ total, page, pages, prev, next, note, unit = "member" }: { total: number; page: number; pages: number; prev: string | null; next: string | null; note?: string; unit?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-[12.5px] text-ink-muted">
      <span className="truncate">
        {total} {total === 1 ? unit : `${unit}s`}
        {pages > 1 ? ` · page ${page + 1} of ${pages}` : ""}
        {note ? ` · ${note}` : ""}
      </span>
      <div className="flex shrink-0 gap-1.5">
        {prev ? (
          <ButtonLink href={prev} variant="outline" size="xs" scroll={false}>
            Previous
          </ButtonLink>
        ) : null}
        {next ? (
          <ButtonLink href={next} variant="outline" size="xs" scroll={false}>
            Next
          </ButtonLink>
        ) : null}
      </div>
    </div>
  );
}
