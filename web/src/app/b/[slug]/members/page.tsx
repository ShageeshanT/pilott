import Link from "next/link";
import { Database } from "lucide-react";
import { listBranchChapters } from "@/data/chapters";
import { countBranchPeople, listBranchRoster } from "@/data/people";
import { findPeople, readPeopleFilter, SHOW, toDirectoryPerson, type Show } from "@/data/people-directory";
import { askingBack } from "@/data/rejoin";
import { teamOptions } from "@/data/teams";
import type { MembershipStatus } from "@/db/schema";
import { answerAskingBack } from "@/actions/roles";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { Pager } from "@/components/ui/pager";
import { LinkTabs } from "@/components/ui/tabs";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { PeopleDirectory } from "@/components/features/people-directory";
import { ListFilters } from "@/components/features/list-filters";
import { getBranchContext } from "@/lib/branch-context";
import { MEMBERSHIP_STATUS_COLORS, MEMBERSHIP_STATUS_LABELS, gradeShort, societyShort } from "@/lib/constants";
import { formatRelative, fullName } from "@/lib/utils";
import { STANDING_LABELS, STANDINGS } from "@/lib/year";

const STATUSES: MembershipStatus[] = ["active", "arrears", "inactive", "unknown"];

const SHOW_LABELS: Record<Show, string> = {
  limit: "At the event limit",
  excom: "On an ExCom",
  verified: "Verified IEEE members",
  unverified: "Not verified yet",
};

export default async function MembersPage({ params, searchParams }: PageProps<"/b/[slug]/members">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const onRoster = sp.tab === "registry" && ctx.isManager;
  return (
    <>
      <PageHeader title="People" />
      {ctx.isManager ? (
        <LinkTabs
          items={[
            { href: `${ctx.base}/members`, label: "Directory", count: await countBranchPeople(ctx.branch.id), param: ["tab", null] },
            { href: `${ctx.base}/members?tab=registry`, label: "IEEE roster", param: ["tab", "registry"] },
          ]}
        />
      ) : null}
      {ctx.isAdmin && !onRoster ? <AskingBack branchId={ctx.branch.id} /> : null}
      {onRoster ? <Roster ctx={ctx} sp={sp} /> : <Directory ctx={ctx} sp={sp} />}
    </>
  );
}

/** Removed people who want to come back. Only here while someone is asking. */
async function AskingBack({ branchId }: { branchId: string }) {
  const people = await askingBack(branchId);
  if (!people.length) return null;
  return (
    <Card className="mb-4">
      <CardHeader title="Asking to come back" description="An officer removed them from the branch before." />
      <ul className="divide-y divide-line border-t border-line">
        {people.map(({ user, askedAt }) => (
          <li key={user.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
            <Avatar user={user} size="sm" />
            <div className="min-w-0 flex-1 basis-40">
              <p className="break-words text-[14px] font-semibold">{fullName(user)}</p>
              <p className="wrap-anywhere text-[12.5px] text-ink-muted">
                {user.email} · asked {formatRelative(askedAt)}
              </p>
            </div>
            <div className="flex gap-1.5">
              <ConfirmButton size="sm" action={answerAskingBack} payload={{ branchId, userId: user.id, answer: "yes" }} aria-label={`Let ${fullName(user)} back in`}>
                Let back in
              </ConfirmButton>
              <ConfirmButton size="sm" variant="ghost" action={answerAskingBack} payload={{ branchId, userId: user.id, answer: "no" }} confirm={`Keep ${fullName(user)} out of the branch?`} aria-label={`Keep ${fullName(user)} out`}>
                Keep out
              </ConfirmButton>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

type TabProps = { ctx: Awaited<ReturnType<typeof getBranchContext>>; sp: Awaited<PageProps<"/b/[slug]/members">["searchParams"]> };

async function Directory({ ctx, sp }: TabProps) {
  const { branch, base, user, isAdmin, isManager } = ctx;
  const [chapters, teams] = await Promise.all([listBranchChapters(branch.id), isAdmin ? teamOptions(branch.id) : []]);
  const choices = chapters.map((c) => ({ id: c.chapter.id, slug: c.chapter.slug, code: c.catalog.code, society: c.catalog.name }));
  const filter = readPeopleFilter((key) => sp[key], choices, branch.maxActiveEvents > 0);
  const { year, everyone, people } = await findPeople(branch, filter, { searchNumbers: isManager });

  const query = new URLSearchParams();
  if (filter.q) query.set("q", filter.q);
  if (filter.chapter) query.set("chapter", filter.chapter.slug);
  if (filter.standing) query.set("standing", filter.standing);
  if (filter.show) query.set("show", filter.show);
  const qs = query.toString();

  return (
    <PeopleDirectory
      branchId={branch.id}
      base={base}
      people={people.map((p) => toDirectoryPerson(p, isAdmin))}
      everyoneCount={everyone.filter((p) => p.user.id !== user.id).length}
      filters={{
        q: filter.q,
        placeholder: isManager ? "Search name, programme or number" : "Search name or programme",
        selects: [
          { name: "chapter", label: "Chapter", value: filter.chapter?.slug ?? "", options: [{ value: "", label: "All chapters" }, ...choices.map((c) => ({ value: c.slug, label: c.code }))] },
          { name: "standing", label: "Standing", value: filter.standing ?? "", options: [{ value: "", label: "Any standing" }, ...STANDINGS.map((v) => ({ value: v, label: STANDING_LABELS[v] }))] },
          {
            name: "show",
            label: "Show",
            value: filter.show ?? "",
            options: [{ value: "", label: "Everyone" }, ...SHOW.filter((v) => v !== "limit" || branch.maxActiveEvents > 0).map((v) => ({ value: v, label: SHOW_LABELS[v] }))],
          },
        ],
      }}
      filtered={!!qs}
      exportHref={`/api/export/${branch.slug}/people${qs ? `?${qs}` : ""}`}
      teams={teams}
      chapters={chapters.map((c) => ({ id: c.chapter.id, name: c.chapter.name }))}
      yearLabel={year.label}
      hoursGoal={branch.hoursGoal}
      eventLimit={branch.maxActiveEvents}
      canManage={isAdmin}
      isOwner={user.isOwner}
      meId={user.id}
    />
  );
}

async function Roster({ ctx, sp }: TabProps) {
  const status = STATUSES.find((v) => v === sp.status) ?? null;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const roster = await listBranchRoster(ctx.branch.id, { status, q: q || null, page: typeof sp.page === "string" ? Number(sp.page) - 1 || 0 : 0 });

  const pageHref = (p: number) => {
    const params = new URLSearchParams({ tab: "registry" });
    if (status) params.set("status", status);
    if (q) params.set("q", q);
    params.set("page", String(p + 1));
    return `${ctx.base}/members?${params.toString()}`;
  };

  return (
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
                  const name = [member.firstName, member.lastName].filter(Boolean).join(" ") || "No name";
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
                        {member.email}
                      </TD>
                      <TD className="max-w-[12rem] truncate text-ink-secondary" title={member.program ?? undefined}>
                        {member.program}
                      </TD>
                      <TD className="text-ink-secondary" title={member.grade ?? undefined}>
                        {gradeShort(member.grade)}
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
                          <span className="text-ink-muted">None</span>
                        )}
                      </TD>
                      <TD>
                        {account ? (
                          <Link href={`/u/${account.handle ?? account.id}`} className="inline-flex items-center font-semibold text-primary-text hover:underline touch:min-h-10">
                            {account.handle ? `@${account.handle}` : "Signed up"}
                          </Link>
                        ) : (
                          <span className="text-ink-muted">Not signed up</span>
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
  );
}

export const metadata = { title: "People" };
