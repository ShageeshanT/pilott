import Link from "next/link";
import { Database, Search } from "lucide-react";
import { listBranches } from "@/data/branches";
import { listRegistry } from "@/data/owner";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { MEMBERSHIP_STATUS_COLORS, MEMBERSHIP_STATUS_LABELS } from "@/lib/constants";
import type { MembershipStatus } from "@/db/schema";
import { formatRelative } from "@/lib/utils";

export const metadata = { title: "IEEE registry" };

const STATUSES: MembershipStatus[] = ["active", "arrears", "inactive", "unknown"];

export default async function RegistryPage(props: PageProps<"/owner/members">) {
  const sp = await props.searchParams;
  const status = typeof sp.status === "string" && (STATUSES as string[]).includes(sp.status) ? (sp.status as MembershipStatus) : null;
  const branchId = typeof sp.branch === "string" && sp.branch ? sp.branch : null;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = typeof sp.page === "string" ? Math.max(0, Number(sp.page) - 1 || 0) : 0;

  const [branches, result] = await Promise.all([listBranches(), listRegistry({ status, branchId, q: q || null, page })]);

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (branchId) params.set("branch", branchId);
    if (q) params.set("q", q);
    params.set("page", String(p + 1));
    return `/owner/members?${params.toString()}`;
  };

  return (
    <>
      <PageHeader
        eyebrow="Platform"
        title="IEEE registry"
        description="Every member from the imported rosters. Accounts link to a row by email, or by member number and email."
        actions={
          <ButtonLink href="/owner/imports" variant="outline" pill>
            Import roster
          </ButtonLink>
        }
      />

      <form className="mb-4 flex flex-wrap items-center gap-2 animate-fade-up" method="get">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <Input name="q" defaultValue={q} placeholder="Search number, name or email" className="h-10 rounded-full pl-10" />
        </div>
        <div className="w-40">
          <Select name="status" defaultValue={status ?? ""} className="h-10 rounded-full">
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {MEMBERSHIP_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-56">
          <Select name="branch" defaultValue={branchId ?? ""} className="h-10 rounded-full">
            <option value="">All branches</option>
            <option value="unmatched">Unmatched to a branch</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.university ?? b.name}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" variant="secondary" pill className="h-10">
          Filter
        </Button>
      </form>

      <Card className="animate-fade-up stagger-1">
        {result.rows.length ? (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Member #</TH>
                  <TH>Name</TH>
                  <TH>Email</TH>
                  <TH>Programme</TH>
                  <TH>Grade</TH>
                  <TH>Status</TH>
                  <TH>Branch</TH>
                  <TH>Account</TH>
                  <TH>Last seen</TH>
                </TR>
              </THead>
              <TBody>
                {result.rows.map(({ member, branchName, branchSlug, account }) => (
                  <TR key={member.id}>
                    <TD className="font-mono text-xs text-ink-secondary">{member.memberNumber}</TD>
                    <TD className="font-semibold">{[member.firstName, member.lastName].filter(Boolean).join(" ") || "—"}</TD>
                    <TD className="text-ink-secondary">{member.email ?? "—"}</TD>
                    <TD className="max-w-44 truncate text-ink-secondary" title={member.program ?? undefined}>
                      {member.program ?? "—"}
                    </TD>
                    <TD className="text-ink-secondary">{member.grade ?? "—"}</TD>
                    <TD>
                      <Badge color={MEMBERSHIP_STATUS_COLORS[member.status]} dot>
                        {MEMBERSHIP_STATUS_LABELS[member.status]}
                      </Badge>
                    </TD>
                    <TD>
                      {branchSlug ? (
                        <Link href={`/b/${branchSlug}`} className="hover:text-primary-text">
                          {branchName}
                        </Link>
                      ) : (
                        <span className="text-ink-muted">{member.studentBranchName ?? "—"}</span>
                      )}
                    </TD>
                    <TD>
                      {account ? (
                        <Link href={`/u/${account.handle ?? account.id}`} className="font-semibold text-primary-text hover:underline">
                          Linked
                        </Link>
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </TD>
                    <TD className="text-ink-muted">{formatRelative(member.lastSeenAt)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-sm text-ink-secondary">
              <span>
                {result.total} members · page {result.page + 1} of {result.pages}
              </span>
              <div className="flex gap-2">
                {result.page > 0 ? (
                  <ButtonLink href={pageHref(result.page - 1)} variant="outline" size="sm" pill>
                    Previous
                  </ButtonLink>
                ) : null}
                {result.page + 1 < result.pages ? (
                  <ButtonLink href={pageHref(result.page + 1)} variant="outline" size="sm" pill>
                    Next
                  </ButtonLink>
                ) : null}
              </div>
            </div>
          </>
        ) : (
          <EmptyState
            icon={<Database />}
            title={q || status || branchId ? "No members match" : "The registry is empty"}
            description={q || status || branchId ? "Try a different filter." : "Import the weekly roster to populate it."}
            action={q || status || branchId ? undefined : <ButtonLink href="/owner/imports">Import roster</ButtonLink>}
          />
        )}
      </Card>
    </>
  );
}
