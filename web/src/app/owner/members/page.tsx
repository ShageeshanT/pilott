import Link from "next/link";
import { Database } from "lucide-react";
import { listBranches } from "@/data/branches";
import { listRegistry } from "@/data/owner";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { Pager } from "@/components/ui/pager";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters } from "@/components/features/list-filters";
import { branchShortName } from "@/components/layout/shell-data";
import { MEMBERSHIP_STATUS_COLORS, MEMBERSHIP_STATUS_LABELS, gradeShort } from "@/lib/constants";
import type { MembershipStatus } from "@/db/schema";
import { requireOwner } from "@/lib/auth";
import { formatRelative } from "@/lib/utils";

export const metadata = { title: "IEEE registry" };

const STATUSES: MembershipStatus[] = ["active", "arrears", "inactive", "unknown"];

export default async function RegistryPage(props: PageProps<"/owner/members">) {
  // The layout asks too, but a layout does not stop its page from running and being sent along.
  await requireOwner();
  const sp = await props.searchParams;
  const status = typeof sp.status === "string" && (STATUSES as string[]).includes(sp.status) ? (sp.status as MembershipStatus) : null;
  const branchId = typeof sp.branch === "string" && sp.branch ? sp.branch : null;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = typeof sp.page === "string" ? Math.max(0, Number(sp.page) - 1 || 0) : 0;

  const [branches, result] = await Promise.all([listBranches(), listRegistry({ status, branchId, q: q || null, page })]);
  // With a single branch (SLIIT) the branch column and filter only repeat the same name.
  const multiBranch = branches.length > 1;
  const filtered = !!(q || status || branchId);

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
        title="IEEE registry"
        actions={
          <ButtonLink href="/owner/imports" variant="outline" size="sm">
            Import roster
          </ButtonLink>
        }
      />

      <ListFilters
        q={q}
        placeholder="Search name, number or email"
        selects={[
          {
            name: "status",
            label: "Status",
            value: status ?? "",
            options: [{ value: "", label: "All statuses" }, ...STATUSES.map((s) => ({ value: s, label: MEMBERSHIP_STATUS_LABELS[s] }))],
          },
          ...(multiBranch
            ? [
                {
                  name: "branch",
                  label: "Branch",
                  value: branchId ?? "",
                  options: [{ value: "", label: "All branches" }, { value: "unmatched", label: "No branch" }, ...branches.map((b) => ({ value: b.id, label: branchShortName(b.name) }))],
                },
              ]
            : []),
        ]}
      />

      <Card>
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
                  {multiBranch ? <TH>Branch</TH> : null}
                  <TH>Account</TH>
                </TR>
              </THead>
              <TBody>
                {result.rows.map(({ member, branchName, branchSlug, account }) => {
                  const name = [member.firstName, member.lastName].filter(Boolean).join(" ") || "—";
                  return (
                    <TR key={member.id}>
                      <TD className="text-[12.5px] text-ink-secondary">{member.memberNumber}</TD>
                      <TD className="max-w-[14rem] truncate font-semibold" title={name}>
                        {name}
                      </TD>
                      <TD className="max-w-[16rem] truncate text-ink-secondary" title={member.email ?? undefined}>
                        {member.email ?? "—"}
                      </TD>
                      <TD className="max-w-[12rem] truncate text-ink-secondary" title={member.program ?? undefined}>
                        {member.program ?? "—"}
                      </TD>
                      <TD className="text-ink-secondary" title={member.grade ?? undefined}>
                        {gradeShort(member.grade) ?? "—"}
                      </TD>
                      <TD>
                        <Badge color={MEMBERSHIP_STATUS_COLORS[member.status]} size="xs" dot>
                          {MEMBERSHIP_STATUS_LABELS[member.status]}
                        </Badge>
                      </TD>
                      {multiBranch ? (
                        <TD className="text-ink-secondary">
                          {branchSlug && branchName ? (
                            <Link href={`/b/${branchSlug}`} className="hover:text-primary-text">
                              {branchShortName(branchName)}
                            </Link>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </TD>
                      ) : null}
                      <TD>
                        {account ? (
                          <Link href={`/u/${account.handle ?? account.id}`} className="font-semibold text-primary-text hover:underline touch:inline-flex touch:min-h-10 touch:items-center">
                            {account.handle ? `@${account.handle}` : "Linked"}
                          </Link>
                        ) : (
                          <span className="text-ink-muted">—</span>
                        )}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
            <Pager
              total={result.total}
              page={result.page}
              pages={result.pages}
              prev={result.page > 0 ? pageHref(result.page - 1) : null}
              next={result.page + 1 < result.pages ? pageHref(result.page + 1) : null}
              note={result.rows[0]?.member.lastSeenAt ? `roster updated ${formatRelative(result.rows[0].member.lastSeenAt)}` : undefined}
            />
          </>
        ) : (
          <EmptyState
            icon={<Database />}
            title={filtered ? "No members match" : "The registry is empty"}
            description={filtered ? "Try another name or number." : "Import the weekly roster to populate it."}
            action={filtered ? undefined : <ButtonLink href="/owner/imports">Import roster</ButtonLink>}
          />
        )}
      </Card>
    </>
  );
}
