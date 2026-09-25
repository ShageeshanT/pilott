/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { CalendarDays, Layers, Users, UsersRound } from "lucide-react";
import { saveBranchChapters } from "@/actions/chapters";
import { listBranchChapters, listCatalog } from "@/data/chapters";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { getBranchContext } from "@/lib/branch-context";
import { chapterLogo } from "@/lib/chapter-logos";
import { chapterDisplayName } from "@/db/seed/catalog";
import { cn } from "@/lib/utils";

const KIND_LABEL = { society: "Society chapter", affinity: "Affinity group", sight: "SIGHT", council: "Council chapter" } as const;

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
      <PageHeader eyebrow={branch.name} title="Chapters" description="Society chapters and affinity groups under the branch. Each has its own officers, teams and events." />

      {chapters.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {chapters.map((c, i) => {
            const logo = chapterLogo(c.catalog.code);
            return (
              <Link key={c.chapter.id} href={`${base}/chapters/${c.chapter.slug}`} className={cn("card-hover flex flex-col rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-card)] animate-fade-up", `stagger-${Math.min(i, 8)}`)}>
                <div className="flex h-12 items-center justify-between gap-3">
                  {logo ? (
                    <img src={logo.src} alt={logo.alt} className="h-11 max-w-[70%] w-auto object-contain object-left" loading="lazy" />
                  ) : (
                    <span className="brand-gradient-cool flex h-10 min-w-10 items-center justify-center rounded-lg px-2 font-display text-xs font-bold text-white">{c.catalog.code}</span>
                  )}
                  <Badge size="xs" outline className="shrink-0">
                    {KIND_LABEL[c.catalog.kind]}
                  </Badge>
                </div>
                <h3 className="mt-3 text-[14px] font-semibold leading-snug">{c.catalog.name}</h3>
                <p className="mt-0.5 truncate text-[11.5px] text-ink-muted">{c.chapter.name}</p>
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-2.5 text-[11.5px] font-medium text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3" /> {c.officerCount} officers
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <UsersRound className="size-3" /> {c.teamCount} teams
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="size-3" /> {c.eventCount} events
                  </span>
                </div>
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
            <CardHeader title="Which chapters does the branch have?" description="Common ones across Sri Lankan student branches are listed first. Unticking a chapter removes its officer roles." />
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
