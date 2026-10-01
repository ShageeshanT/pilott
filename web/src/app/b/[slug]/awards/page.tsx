import Link from "next/link";
import { Crown, Trash2, Trophy } from "lucide-react";
import { deleteAward } from "@/actions/volunteering";
import { branchPeopleOptions } from "@/data/people";
import { listAwards } from "@/data/volunteering";
import { AwardDialog } from "@/components/features/volunteer/award-dialog";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getBranchContext } from "@/lib/branch-context";
import { awardPeriod } from "@/lib/constants";
import { cn, fullName } from "@/lib/utils";

/** Volunteer of the Month and other recognitions, most recent first. */
export default async function AwardsPage({ params }: PageProps<"/b/[slug]/awards">) {
  const { slug } = await params;
  const ctx = await getBranchContext(slug);
  const { branch } = ctx;
  const [rows, people] = await Promise.all([listAwards(branch.id), ctx.isAdmin ? branchPeopleOptions(branch.id) : Promise.resolve([])]);
  const years = [...new Set(rows.map((r) => r.award.periodYear))];
  const now = new Date();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Awards and recognition"
        description="Volunteer of the Month and the other thank-yous from the Student Branch."
        actions={ctx.isAdmin ? <AwardDialog branchId={branch.id} people={people} month={now.getMonth() + 1} year={now.getFullYear()} /> : null}
      />

      {rows.length ? (
        <div className="space-y-7">
          {years.map((year, yi) => (
            <section key={year} className="animate-fade-up">
              <h2 className="kicker mb-3">{year}</h2>
              <div className="space-y-2.5">
                {rows
                  .filter((r) => r.award.periodYear === year)
                  .map(({ award, user }, i) => {
                    const featured = yi === 0 && i === 0;
                    return (
                      <article key={award.id} className={cn("flex items-center gap-4 card p-4", featured ? "bg-warning-soft" : "bg-surface")}>
                        <span className="relative shrink-0">
                          <Avatar user={user} size={featured ? "xl" : "lg"} />
                          {featured ? (
                            <span className="absolute -right-1 -top-1 grid size-6 place-items-center rounded-full bg-warning text-canvas">
                              <Crown className="size-3.5" />
                            </span>
                          ) : null}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <Link href={`/u/${user.handle ?? user.id}`} className={cn("font-semibold hover:text-primary-text", featured ? "text-[1.1rem]" : "text-[15px]")}>
                              {fullName(user)}
                            </Link>
                            <Badge color="amber" size="xs">
                              <Trophy /> {award.title}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-[12.5px] text-ink-muted">{awardPeriod(award.periodMonth, award.periodYear)}</p>
                          <p className="mt-1.5 text-[13.5px] italic text-ink-secondary">“{award.caption}”</p>
                        </div>
                        {ctx.isAdmin ? (
                          <ConfirmButton action={deleteAward} payload={{ awardId: award.id }} confirm={`Remove this award from ${user.firstName}?`} variant="ghost" size="icon-sm" aria-label="Remove award" title="Remove award" className="shrink-0 self-start">
                            <Trash2 />
                          </ConfirmButton>
                        ) : null}
                      </article>
                    );
                  })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <Card className="animate-fade-up">
          <EmptyState icon={<Trophy />} title="No awards yet" description={ctx.isAdmin ? "Name the first Volunteer of the Month. It shows here and on their record." : "Volunteer of the Month recipients appear here once the ExCom names them."} />
        </Card>
      )}
    </div>
  );
}

export const metadata = { title: "Awards" };
