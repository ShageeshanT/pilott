import Link from "next/link";
import { Building2, ExternalLink } from "lucide-react";
import { listBranchesWithStats } from "@/data/branches";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

export const metadata = { title: "Branches" };

export default async function BranchesPage() {
  const branches = await listBranchesWithStats();
  return (
    <>
      <PageHeader
        eyebrow="Platform"
        title="Branches"
        description="Each branch is its own workspace with officers, chapters, teams and events."
        actions={
          <ButtonLink href="/owner/branches/new" variant="outline" pill>
            <Building2 /> Register a branch
          </ButtonLink>
        }
      />
      <Card className="animate-fade-up">
        {branches.length ? (
          <Table>
            <THead>
              <TR>
                <TH>Branch</TH>
                <TH>IEEE code</TH>
                <TH>Roster</TH>
                <TH>Accounts</TH>
                <TH>Chapters</TH>
                <TH>ExCom</TH>
                <TH className="text-right">Open</TH>
              </TR>
            </THead>
            <TBody>
              {branches.map((b) => (
                <TR key={b.branch.id}>
                  <TD>
                    <Link href={`/owner/branches/${b.branch.id}`} className="font-semibold hover:text-primary-text">
                      {b.branch.name}
                    </Link>
                    <div className="text-xs text-ink-muted">{b.branch.university ?? "—"}</div>
                  </TD>
                  <TD className="text-ink-secondary">{b.branch.ieeeCode ?? "—"}</TD>
                  <TD>
                    {b.rosterCount} <span className="text-ink-muted">({b.paidCount} paid)</span>
                  </TD>
                  <TD>{b.accountCount}</TD>
                  <TD>{b.chapterCount}</TD>
                  <TD>{b.adminCount ? b.adminCount : <Badge color="amber">none</Badge>}</TD>
                  <TD className="text-right">
                    <Link href={`/b/${b.branch.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-primary-text hover:underline">
                      Workspace <ExternalLink className="size-3.5" />
                    </Link>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={<Building2 />} title="No branches yet" description="Register a branch and its first admin." action={<ButtonLink href="/owner/branches/new">Register a branch</ButtonLink>} />
        )}
      </Card>
    </>
  );
}
