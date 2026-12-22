/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Layers } from "lucide-react";
import { saveBranchChapters } from "@/actions/chapters";
import { chapterNumbers } from "@/data/chapter-overview";
import { listBranchChapters, listCatalog, listChapterOfficers } from "@/data/chapters";
import { ChapterMark } from "@/components/ui/chapter-logo";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { getBranchContext } from "@/lib/branch-context";
import { chapterLogo } from "@/lib/chapter-logos";
import { chapterDisplayName } from "@/db/seed/catalog";
import { cn, fullName, pluralize } from "@/lib/utils";
import { currentYear } from "@/lib/year";

export default async function ChaptersPage({ params }: PageProps<"/b/[slug]/chapters">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  const { branch, base } = ctx;
  const year = currentYear(branch.yearStartMonth);
  const [chapters, officers, catalog] = await Promise.all([listBranchChapters(branch.id), listChapterOfficers(branch.id), ctx.isAdmin ? listCatalog() : []]);
  const numbers = await chapterNumbers(
    branch.id,
    chapters.map((c) => ({ id: c.chapter.id, society: c.catalog.name })),
    year,
  );
  const holding = (chapterId: string, seat: string) => officers.filter((o) => o.role.scopeId === chapterId && o.role.positionTitle === seat).map((o) => fullName(o.user));
  const active = new Set(chapters.map((c) => c.catalog.id));
  const common = catalog.filter((c) => c.commonInLk);
  const others = catalog.filter((c) => !c.commonInLk);

  return (
    <>
      <PageHeader title="Chapters" description={chapters.length ? `Events and verified hours are for ${year.label}. A joint event counts for each chapter.` : undefined} />

      {chapters.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {chapters.map((c) => {
            const logo = chapterLogo(c.catalog.code);
            const n = numbers.get(c.chapter.id)!;
            const chair = holding(c.chapter.id, "Chair");
            const secretary = holding(c.chapter.id, "Secretary");
            return (
              <Link
                key={c.chapter.id}
                href={`${base}/chapters/${c.chapter.slug}`}
                title={c.catalog.name}
                className="card-hover flex min-w-0 flex-col gap-3 card bg-surface p-3"
              >
                <div className={cn("flex h-[4.5rem] items-center rounded-2xl px-4", logo ? "bg-plate" : "bg-raised/60")}>
                  {logo ? (
                    <img src={logo.full.src} width={logo.full.width} height={logo.full.height} alt={logo.alt} className="h-auto max-h-12 w-auto max-w-full object-contain object-left" loading="lazy" />
                  ) : (
                    <span className="flex items-center gap-2.5">
                      <span className="flex h-9 min-w-9 items-center justify-center rounded-2xl bg-primary-soft px-2 text-[12px] font-medium text-primary-text">{c.catalog.code}</span>
                      <span className="font-display text-[16px] leading-snug">{c.catalog.name}</span>
                    </span>
                  )}
                </div>
                <div className="space-y-0.5 px-1 text-[13px]">
                  <p className={cn("truncate", chair.length ? "font-semibold" : "text-ink-muted")} title={chair.join(", ") || undefined}>
                    {chair.length ? (
                      <>
                        {chair.join(", ")} <span className="font-normal text-ink-muted">· Chair</span>
                      </>
                    ) : (
                      "No Chair yet"
                    )}
                  </p>
                  {secretary.length ? (
                    <p className="truncate text-ink-secondary" title={secretary.join(", ")}>
                      {secretary.join(", ")} <span className="text-ink-muted">· Secretary</span>
                    </p>
                  ) : null}
                </div>
                <dl className="mt-auto flex gap-5 border-t border-line px-1 pt-3">
                  {n.members === null ? null : <Figure value={n.members} label={n.members === 1 ? "member" : "members"} />}
                  <Figure value={n.events} label={n.events === 1 ? "event" : "events"} />
                  <Figure value={n.hours} label={n.hours === 1 ? "hour" : "hours"} />
                </dl>
                {n.finished ? (
                  <p className="px-1 text-[12.5px] text-ink-secondary">
                    vTools: {n.onVtools} of {pluralize(n.finished, "finished event")} reported
                    {n.finished > n.onVtools ? <span className="text-warning-dark">, {n.finished - n.onVtools} to go</span> : null}
                  </p>
                ) : null}
              </Link>
            );
          })}
        </div>
      ) : (
        <Card>
          <EmptyState icon={<Layers />} title="No chapters selected yet" description={ctx.isAdmin ? "Tick the chapters your branch runs below and save." : "A branch officer needs to select the chapters first."} />
        </Card>
      )}

      {ctx.isAdmin ? (
        <Card className="mt-6">
          <ActionForm action={saveBranchChapters}>
            <input type="hidden" name="branchId" value={branch.id} />
            <CardHeader title="Which chapters does the branch run?" description="Unticking a chapter removes its officer roles." />
            <CardContent className="space-y-5 pt-0">
              <FormError />
              <fieldset>
                <legend className="eyebrow mb-2.5">Common in Sri Lanka</legend>
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {common.map((c) => (
                    <CatalogRow key={c.id} entry={c} checked={active.has(c.id)} university={branch.university} />
                  ))}
                </div>
              </fieldset>
              <details className="group">
                <summary className="min-h-7 cursor-pointer select-none py-1 text-[13px] font-semibold text-primary-text touch:min-h-10 touch:py-2.5">Other IEEE societies and councils ({others.length})</summary>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {others.map((c) => (
                    <CatalogRow key={c.id} entry={c} checked={active.has(c.id)} university={branch.university} />
                  ))}
                </div>
              </details>
            </CardContent>
            <CardFooter>
              <SubmitButton pendingText="Saving…">Save chapters</SubmitButton>
            </CardFooter>
          </ActionForm>
        </Card>
      ) : null}
    </>
  );
}

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-[12px] text-ink-muted">{label}</dt>
      <dd className="text-[18px] font-semibold leading-tight tabular-nums">{value}</dd>
    </div>
  );
}

function CatalogRow({
  entry,
  checked,
  university,
}: {
  entry: { id: string; code: string; name: string; kind: "society" | "affinity" | "sight" | "council"; description: string | null };
  checked: boolean;
  university: string | null;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-raised/60 p-3 transition-colors duration-200 hover:bg-raised has-[:checked]:bg-primary-bg">
      <Checkbox name="catalogId" value={entry.id} defaultChecked={checked} className="mt-0.5" />
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold">
          {entry.code} <span className="font-normal text-ink-secondary">· {entry.name}</span>
        </span>
        <span className="block truncate text-[11.5px] text-ink-muted" title={chapterDisplayName(entry, university)}>
          {entry.description ?? chapterDisplayName(entry, university)}
        </span>
      </span>
      {chapterLogo(entry.code) ? (
        <span className="ml-auto self-center">
          <ChapterMark name={entry.code} />
        </span>
      ) : null}
    </label>
  );
}

export const metadata = { title: "Chapters" };
