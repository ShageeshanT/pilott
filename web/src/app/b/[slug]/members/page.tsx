import Link from "next/link";
import { notFound } from "next/navigation";
import { Database } from "lucide-react";
import { listBranchChapters } from "@/data/chapters";
import { listBranchPeople, listBranchRoster } from "@/data/people";
import { teamOptions } from "@/data/teams";
import type { MembershipStatus } from "@/db/schema";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { Pager } from "@/components/ui/pager";
import { LinkTabs } from "@/components/ui/tabs";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { PeopleDirectory } from "@/components/features/people-directory";
import { ListFilters } from "@/components/features/list-filters";
import { getBranchContext } from "@/lib/branch-context";
import { MEMBERSHIP_STATUS_COLORS, MEMBERSHIP_STATUS_LABELS, gradeShort, societyShort } from "@/lib/constants";
import { formatRelative } from "@/lib/utils";

const STATUSES: MembershipStatus[] = ["active", "arrears", "inactive", "unknown"];

export default async function MembersPage({ params, searchParams }: PageProps<"/b/[slug]/members">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const { branch, base } = ctx;
  if (!ctx.canSeePeople) notFound();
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
      <PageHeader title="People" />
      {ctx.isManager ? (
        <LinkTabs
          items={[
            { href: `${base}/members`, label: "Directory", count: people.length, param: ["tab", null] },
            { href: `${base}/members?tab=registry`, label: "IEEE roster", param: ["tab", "registry"] },
          ]}
        />
      ) : null}

      {tab === "people" ? (
        <PeopleDirectory branchId={branch.id} people={people} teams={teams} chapters={chapters.map((c) => ({ id: c.chapter.id, name: c.chapter.name }))} canManage={ctx.isAdmin} isOwner={ctx.user.isOwner} meId={ctx.user.id} />
      ) : roster ? (
        <>
          <ListFilters
            q={q}
            placeholder="Search name, number, email or programme"
            selects={[
              {
                name: "status",
                label: "Status",
                value: status ?? "",
                options: [{ value: "", label: "All statuses" }, ...STATUSES.map((s) => ({ value: s, label: MEMBERSHIP_STATUS_LABELS[s] }))],
              },
            ]}
          />
          <Card>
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
                    {roster.rows.map(({ member, account }) => {
                      const name = [member.firstName, member.lastName].filter(Boolean).join(" ") || "—";
                      const societies = (member.societies ?? "")
                        .split(",")
                        .map((x) => x.trim())
                        .filter(Boolean);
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
                          <TD title={member.societies ?? undefined}>
                            {societies.length ? (
                              <div className="flex items-center gap-1">
                                {societies.slice(0, 2).map((x) => (
                                  <Badge key={x} size="xs" outline>
                                    {societyShort(x)}
                                  </Badge>
                                ))}
                                {societies.length > 2 ? <span className="text-[11px] text-ink-muted">+{societies.length - 2}</span> : null}
                              </div>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </TD>
                          <TD>
                            {account ? (
                              <Link href={`/u/${account.handle ?? account.id}`} className="font-semibold text-primary-text hover:underline">
                                {account.handle ? `@${account.handle}` : "Signed up"}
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
                  total={roster.total}
                  page={roster.page}
                  pages={roster.pages}
                  prev={roster.page > 0 ? pageHref(roster.page - 1) : null}
                  next={roster.page + 1 < roster.pages ? pageHref(roster.page + 1) : null}
                  note={roster.rows[0]?.member.lastSeenAt ? `roster updated ${formatRelative(roster.rows[0].member.lastSeenAt)}` : undefined}
                />
              </>
            ) : (
              <EmptyState
                icon={<Database />}
                title={q || status ? "No members match" : "No roster rows for this branch yet"}
                description={q || status ? "Try another name or number." : "Import the latest SAMIEEE export from the admin console."}
              />
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}

export const metadata = { title: "People" };
