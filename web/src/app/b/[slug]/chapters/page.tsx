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
              c.officerCount ? pluralize(c.officerCount, "officer") : null,
              c.teamCount ? pluralize(c.teamCount, "team") : null,
              c.eventCount ? pluralize(c.eventCount, "event") : null,
            ].filter(Boolean);
            return (
              <Link
                key={c.chapter.id}
                href={`${base}/chapters/${c.chapter.slug}`}
                title={c.catalog.name}
                className={cn("card-hover flex flex-col justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-card)] animate-fade-up", `stagger-${Math.min(i, 8)}`)}
              >
                <div className="flex h-14 items-center">
                  {logo ? (
                    <img src={logo.src} alt={logo.alt} className="max-h-14 max-w-full object-contain object-left" loading="lazy" />
                  ) : (
                    <span className="flex items-center gap-2.5">
                      <span className="brand-gradient-cool flex h-10 min-w-10 items-center justify-center rounded-lg px-2 font-display text-xs font-bold text-white">{c.catalog.code}</span>
                      <span className="text-[14px] font-semibold leading-snug">{c.catalog.name}</span>
                    </span>
                  )}
                </div>
                <p className="text-[12px] text-ink-muted">{counts.length ? counts.join(" · ") : "Nothing yet"}</p>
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
                <legend className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">Common in Sri Lanka</legend>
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
    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line p-2.5 transition-colors hover:bg-hover has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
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
