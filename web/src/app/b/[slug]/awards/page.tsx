import Link from "next/link";
import { Trash2, Trophy } from "lucide-react";
import { deleteAward } from "@/actions/volunteering";
import { awardPeople, certificateNames, openNominationCount } from "@/data/nominations";
import { listAwards } from "@/data/volunteering";
import { QuerySelect } from "@/components/features/reports/query-select";
import { AwardDialog } from "@/components/features/volunteer/award-dialog";
import { Nominations } from "@/components/features/volunteer/awards/nominations";
import { PrintedNameNotice } from "@/components/features/volunteer/printed-name-notice";
import { CertificateLink } from "@/components/features/volunteer/record";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { LinkTabs } from "@/components/ui/tabs";
import { getBranchContext } from "@/lib/branch-context";
import { awardPeriod } from "@/lib/constants";
import { printedName } from "@/lib/pdf-text";
import { sriLankaNow } from "@/lib/time";
import { fullName } from "@/lib/utils";
import { branchYear, currentYear } from "@/lib/year";

/** Volunteer of the Month and other recognitions, and the names put forward for the yearly ones. */
export default async function AwardsPage({ params, searchParams }: PageProps<"/b/[slug]/awards">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  const { branch, user, base, isAdmin } = ctx;
  const start = branch.yearStartMonth;
  const nominating = sp.tab === "nominations";
  const [rows, waiting, people, prints, name] = await Promise.all([listAwards(branch.id), isAdmin ? openNominationCount(branch.id) : 0, isAdmin ? awardPeople(branch.id, user.id) : [], isAdmin ? certificateNames(branch.id) : new Map<string, string>(), printedName(user)]);

  // March 2027 belongs to 2026/27, so a monthly award sits with the yearly ones of the same branch year.
  const yearOf = ({ award }: (typeof rows)[number]) => (award.periodMonth && award.periodMonth < start ? award.periodYear - 1 : award.periodYear);
  const years = [...new Set(rows.map(yearOf))].sort((a, b) => b - a);
  const picked = years.find((y) => String(y) === sp.year);
  const shown = picked === undefined ? years : [picked];
  const now = sriLankaNow();

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Awards"
        actions={isAdmin && !nominating ? <AwardDialog branchId={branch.id} people={people.map((p) => ({ ...p, printsAs: prints.get(p.id) }))} month={now.getMonth() + 1} year={now.getFullYear()} branchYear={currentYear(start).start} startMonth={start} /> : null}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <LinkTabs
          className="mb-0"
          items={[
            { href: `${base}/awards`, label: "Awards", param: ["tab", null] },
            { href: `${base}/awards?tab=nominations`, label: "Nominations", count: waiting || undefined, param: ["tab", "nominations"] },
          ]}
        />
        {!nominating && years.length > 1 ? (
          <QuerySelect name="year" label="Year" value={picked === undefined ? "" : String(picked)} options={[{ value: "", label: "All years" }, ...years.map((y) => ({ value: String(y), label: branchYear(y, start).label }))]} />
        ) : null}
      </div>

      {nominating ? (
        <Nominations branch={branch} userId={user.id} isAdmin={isAdmin} isOwner={user.isOwner} awards={rows} />
      ) : rows.length ? (
        <div className="space-y-7">
          {rows.some((r) => r.user.id === user.id) ? <PrintedNameNotice name={name} what="Your certificates" /> : null}
          {shown.map((year) => (
            <section key={year}>
              <h2 className="kicker mb-3">{branchYear(year, start).label}</h2>
              <div className="space-y-2.5">
                {rows
                  .filter((r) => yearOf(r) === year)
                  .map(({ award, user: winner }) => (
                    <Card key={award.id} className="p-4">
                      <div className="flex items-start gap-3.5">
                        <Avatar user={winner} size="lg" />
                        <div className="min-w-0 flex-1">
                          <Link href={`/u/${winner.handle ?? winner.id}`} className="inline-flex min-h-[24px] max-w-full items-center text-[15.5px] font-semibold hover:text-primary-text touch:min-h-10">
                            <span className="line-clamp-2 break-words">{fullName(winner)}</span>
                          </Link>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <Badge color="amber" size="xs" className="max-w-full">
                              <Trophy /> {award.title}
                            </Badge>
                            <span className="text-[12.5px] text-ink-muted">{awardPeriod(award.periodMonth, award.periodYear, start)}</span>
                          </div>
                        </div>
                      </div>
                      <p className="mt-3 break-words text-[13.5px] text-ink-secondary">“{award.caption}”</p>
                      {isAdmin || winner.id === user.id ? (
                        <div className="mt-3 flex items-center gap-1.5">
                          <CertificateLink awardId={award.id} title={`${award.title}, ${fullName(winner)}`} />
                          {isAdmin ? (
                            <ConfirmButton action={deleteAward} payload={{ awardId: award.id }} confirm={`Remove this award from ${winner.firstName}?`} variant="ghost" size="icon-xs" aria-label={`Remove ${award.title} from ${fullName(winner)}`} title="Remove award">
                              <Trash2 />
                            </ConfirmButton>
                          ) : null}
                        </div>
                      ) : null}
                    </Card>
                  ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            art="trophy"
            title="No awards yet"
            description={isAdmin ? "Name the first Volunteer of the Month. It shows here and on their record." : "The people the SB ExCom thanks show up here. You can put a name forward."}
            action={
              isAdmin ? undefined : (
                <ButtonLink href={`${base}/awards?tab=nominations`} variant="secondary">
                  Nominate someone
                </ButtonLink>
              )
            }
          />
        </Card>
      )}
    </div>
  );
}

export const metadata = { title: "Awards" };
