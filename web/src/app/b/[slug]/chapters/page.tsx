/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Layers } from "lucide-react";
import { saveBranchChapters } from "@/actions/chapters";
import { listBranchChapters, listCatalog } from "@/data/chapters";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { getBranchContext } from "@/lib/branch-context";
import { chapterLogo } from "@/lib/chapter-logos";
import { chapterDisplayName } from "@/db/seed/catalog";
import { cn, pluralize } from "@/lib/utils";

export default async function ChaptersPage({ params }: PageProps<"/b/[slug]/chapters">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  const { branch, base } = ctx;
  const [chapters, catalog] = await Promise.all([listBranchChapters(branch.id), ctx.isAdmin ? listCatalog() : Promise.resolve([])]);
  const active = new Set(chapters.map((c) => c.catalog.id));
  const common = catalog.filter((c) => c.commonInLk);
  const others = catalog.filter((c) => !c.commonInLk);

  return (
    <>
      <PageHeader title="Chapters" />

      {chapters.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {chapters.map((c, i) => {
            const logo = chapterLogo(c.catalog.code);
            const counts = [
              c.officerCount ? pluralize(c.officerCount, "ExCom seat") : null,
              c.teamCount ? pluralize(c.teamCount, "team") : null,
              c.eventCount ? pluralize(c.eventCount, "event") : null,
            ].filter(Boolean);
            return (
              <Link
                key={c.chapter.id}
                href={`${base}/chapters/${c.chapter.slug}`}
                title={c.catalog.name}
                className={cn("card-hover flex flex-col justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3 animate-fade-up", `stagger-${Math.min(i, 8)}`)}
              >
                <div className={cn("flex h-[4.5rem] items-center rounded-[var(--radius-control)] px-3.5", logo ? "bg-plate" : "hatch-soft border border-line")}>
                  {logo ? (
                    <img src={logo.src} alt={logo.alt} className="max-h-12 max-w-full object-contain object-left" loading="lazy" />
                  ) : (
                    <span className="flex items-center gap-2.5">
                      <span className="flex h-9 min-w-9 items-center justify-center rounded-[var(--radius-control)] border border-primary-ring bg-primary-soft px-2 font-mono text-[10.5px] font-medium tracking-[0.04em] text-primary-text">{c.catalog.code}</span>
                      <span className="font-display text-[16px] leading-snug">{c.catalog.name}</span>
                    </span>
                  )}
                </div>
                <p className="px-1 font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted">{counts.length ? counts.join(" · ") : "Nothing yet"}</p>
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
        <Card className="mt-6 animate-fade-up stagger-2">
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
                <summary className="cursor-pointer select-none text-[13px] font-semibold text-primary-text">Other IEEE societies and councils ({others.length})</summary>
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
    <label className="flex cursor-pointer items-start gap-2.5 rounded-[var(--radius-control)] border border-line p-2.5 transition-colors duration-200 hover:bg-hover has-[:checked]:border-primary-ring has-[:checked]:bg-primary-soft">
      <Checkbox name="catalogId" value={entry.id} defaultChecked={checked} className="mt-0.5" />
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold">
          {entry.code} <span className="font-normal text-ink-secondary">· {entry.name}</span>
        </span>
        <span className="block truncate text-[11.5px] text-ink-muted" title={chapterDisplayName(entry, university)}>
          {entry.description ?? chapterDisplayName(entry, university)}
        </span>
      </span>
    </label>
  );
}

export const metadata = { title: "Chapters" };
