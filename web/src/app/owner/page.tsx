import Link from "next/link";
import { ArrowRight, Building2, Database, ShieldCheck, Upload, Users } from "lucide-react";
import { listBranchesWithStats } from "@/data/branches";
import { listImports, platformStats } from "@/data/owner";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, StatCard } from "@/components/ui/page-header";
import { formatRelative } from "@/lib/utils";

export const metadata = { title: "Admin console" };

export default async function OwnerHome() {
  const [stats, branches, imports] = await Promise.all([platformStats(), listBranchesWithStats(), listImports(5)]);
  return (
    <>
      <PageHeader
        eyebrow="Platform"
        title="Admin console"
        description="The roster, imports and branch registration. Day-to-day work happens inside the branch workspace."
        actions={
          <ButtonLink href="/owner/imports" variant="gradient" pill>
            <Upload /> Import roster
          </ButtonLink>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="IEEE members in the roster" value={stats.roster.total} hint={`${stats.roster.paid} paid · ${stats.roster.unpaid} unpaid${stats.roster.unmatched ? ` · ${stats.roster.unmatched} unmatched` : ""}`} icon={<Database />} tone="primary" href="/owner/members" />
        <StatCard label="Accounts" value={stats.accounts.total} hint={`${stats.accounts.verified} verified IEEE members`} icon={<Users />} tone="cyan" />
        <StatCard label="Branches" value={stats.branches} icon={<Building2 />} href="/owner/branches" />
        <StatCard
          label="Last roster update"
          value={stats.lastImport ? formatRelative(stats.lastImport.completedAt) : "Seeded"}
          hint={stats.lastImport ? `${stats.lastImport.inserted + stats.lastImport.updated} rows from ${stats.lastImport.fileName}` : "Upload the weekly SAMIEEE export to keep paid / unpaid current"}
          icon={<ShieldCheck />}
          tone={stats.lastImport ? "success" : "warning"}
          href="/owner/imports"
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 animate-fade-up">
          <CardHeader title="Branches" actions={<ButtonLink href="/owner/branches" variant="ghost" size="sm">Manage</ButtonLink>} />
          <CardContent className="space-y-2 pt-0">
            {branches.length ? (
              branches.map((b) => (
                <Link key={b.branch.id} href={`/b/${b.branch.slug}`} className="flex items-center gap-4 rounded-xl border border-line px-4 py-3 transition-colors hover:bg-hover">
                  <span className="brand-gradient-cool flex size-10 shrink-0 items-center justify-center rounded-xl text-white">
                    <Building2 className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{b.branch.name}</span>
                    <span className="block text-xs text-ink-muted">
                      {b.rosterCount} on roster · {b.paidCount} paid · {b.accountCount} signed up · {b.chapterCount} chapters
                    </span>
                  </span>
                  {b.adminCount ? <Badge color="indigo">{b.adminCount} ExCom</Badge> : <Badge color="amber">No admins</Badge>}
                  <ArrowRight className="size-4 text-ink-muted" />
                </Link>
              ))
            ) : (
              <EmptyState icon={<Building2 />} title="No branches yet" action={<ButtonLink href="/owner/branches/new">Register a branch</ButtonLink>} />
            )}
          </CardContent>
        </Card>

        <Card className="animate-fade-up stagger-2">
          <CardHeader title="Recent imports" actions={<ButtonLink href="/owner/imports" variant="ghost" size="sm">All</ButtonLink>} />
          <CardContent className="space-y-2 pt-0">
            {imports.length ? (
              imports.map(({ imp }) => (
                <Link key={imp.id} href={`/owner/imports/${imp.id}`} className="block rounded-xl border border-line p-3 transition-colors hover:bg-hover">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{imp.fileName}</span>
                    <Badge color={imp.status === "completed" ? "mint" : imp.status === "failed" ? "rose" : "amber"} size="xs">
                      {imp.status}
                    </Badge>
                  </div>
                  <div className="mt-1 text-xs text-ink-muted">
                    {imp.status === "completed" ? `${imp.inserted} new · ${imp.updated} updated · ${imp.skipped} skipped` : `${imp.totalRows} rows waiting for review`} · {formatRelative(imp.createdAt)}
                  </div>
                </Link>
              ))
            ) : (
              <p className="text-sm text-ink-secondary">The roster was seeded from the bundled SLIIT export. Upload the next weekly file here.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
