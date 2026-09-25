import Link from "next/link";
import { Database, Search } from "lucide-react";
import { listBranchChapters } from "@/data/chapters";
import { listBranchPeople, listBranchRoster } from "@/data/people";
import { teamOptions } from "@/data/teams";
import type { MembershipStatus } from "@/db/schema";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { LinkTabs } from "@/components/ui/tabs";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { PeopleDirectory } from "@/components/features/people-directory";
import { getBranchContext } from "@/lib/branch-context";
import { MEMBERSHIP_STATUS_COLORS, MEMBERSHIP_STATUS_LABELS, societyShort } from "@/lib/constants";
import { formatRelative } from "@/lib/utils";

const STATUSES: MembershipStatus[] = ["active", "arrears", "inactive", "unknown"];

export default async function MembersPage({ params, searchParams }: PageProps<"/b/[slug]/members">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const { branch, base } = ctx;
  const tab = sp.tab === "registry" && ctx.isManager ? "registry" : "people";

  const [people, teams, chapters] = await Promise.all([listBranchPeople(branch.id), teamOptions(branch.id), listBranchChapters(branch.id)]);

  const status = typeof sp.status === "string" && (STATUSES as string[]).includes(sp.status) ? (sp.status as MembershipStatus) : null;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = typeof sp.page === "string" ? Math.max(0, Number(sp.page) - 1 || 0) : 0;
  const roster = tab === "registry" ? await listBranchRoster(branch.id, { status, q: q || null, page }) : null;

  const pageHref = (p: number) => {
    const params = new URLSearchParams({ tab: "registry" });
    if (status) params.set("status", status);
    if (q) params.set("q", q);
    params.set("page", String(p + 1));
    return `${base}/members?${params.toString()}`;
  };

  return (
    <>
      <PageHeader
        eyebrow={branch.name}
        title="People"
        description={ctx.isManager ? "Everyone who signed up, and the IEEE roster the branch imports each week." : "Everyone in the branch. Open a profile to see roles and teams."}
      />
      {ctx.isManager ? (
        <LinkTabs
          items={[
            { href: `${base}/members`, label: "Directory", count: people.length, param: ["tab", null] },
            { href: `${base}/members?tab=registry`, label: "IEEE roster", param: ["tab", "registry"] },
          ]}
        />
      ) : null}

      {tab === "people" ? (
        <PeopleDirectory branchId={branch.id} people={people} teams={teams} chapters={chapters.map((c) => ({ id: c.chapter.id, name: c.chapter.name }))} canManage={ctx.isAdmin} meId={ctx.user.id} />
      ) : roster ? (
        <>
          <form method="get" className="mb-4 flex flex-wrap items-center gap-2 animate-fade-up">
            <input type="hidden" name="tab" value="registry" />
            <div className="relative min-w-60 flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
              <Input name="q" defaultValue={q} placeholder="Search number, name, email or programme" className="h-10 rounded-full pl-10" />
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
            <Button type="submit" variant="secondary" pill className="h-10">
              Filter
            </Button>
          </form>
          <Card className="animate-fade-up stagger-1">
            {roster.rows.length ? (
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
                      <TH>Societies</TH>
                      <TH>Account</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {roster.rows.map(({ member, account }) => (
                      <TR key={member.id}>
                        <TD className="font-mono text-xs text-ink-secondary">{member.memberNumber}</TD>
                        <TD className="font-semibold">{[member.firstName, member.lastName].filter(Boolean).join(" ") || "—"}</TD>
                        <TD className="text-ink-secondary">{member.email ?? "—"}</TD>
                        <TD className="max-w-48 truncate text-ink-secondary" title={member.program ?? undefined}>
                          {member.program ?? "—"}
                        </TD>
                        <TD className="text-ink-secondary">{member.grade ?? "—"}</TD>
                        <TD>
                          <Badge color={MEMBERSHIP_STATUS_COLORS[member.status]} dot>
                            {MEMBERSHIP_STATUS_LABELS[member.status]}
                          </Badge>
                        </TD>
                        <TD>
                          <div className="flex max-w-56 flex-wrap gap-1" title={member.societies ?? undefined}>
                            {(member.societies ?? "")
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean)
                              .slice(0, 3)
                              .map((s) => (
                                <Badge key={s} size="xs" outline>
                                  {societyShort(s)}
                                </Badge>
                              ))}
                          </div>
                        </TD>
                        <TD>
                          {account ? (
                            <Link href={`/u/${account.handle ?? account.id}`} className="font-semibold text-primary-text hover:underline">
                              Signed up
                            </Link>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
                <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-sm text-ink-secondary">
                  <span>
                    {roster.total} members · page {roster.page + 1} of {roster.pages}
                    {roster.rows[0]?.member.lastSeenAt ? ` · roster updated ${formatRelative(roster.rows[0].member.lastSeenAt)}` : ""}
                  </span>
                  <div className="flex gap-2">
                    {roster.page > 0 ? (
                      <ButtonLink href={pageHref(roster.page - 1)} variant="outline" size="sm" pill>
                        Previous
                      </ButtonLink>
                    ) : null}
                    {roster.page + 1 < roster.pages ? (
                      <ButtonLink href={pageHref(roster.page + 1)} variant="outline" size="sm" pill>
                        Next
                      </ButtonLink>
                    ) : null}
                  </div>
                </div>
              </>
            ) : (
              <EmptyState
                icon={<Database />}
                title={q || status ? "No members match" : "No roster rows for this branch yet"}
                description={q || status ? "Try another filter." : "Import the latest SAMIEEE export from the admin console."}
              />
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}

export const metadata = { title: "People" };
