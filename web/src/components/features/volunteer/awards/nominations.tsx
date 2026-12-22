import Link from "next/link";
import { awardPeople, certificateNames, listMyNominations, listNominations, type NominationRow } from "@/data/nominations";
import type { listAwards } from "@/data/volunteering";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, Section } from "@/components/ui/page-header";
import { AWARD_CATEGORIES, awardPeriod, type ChipColor } from "@/lib/constants";
import { fullName, pluralize } from "@/lib/utils";
import { currentYear } from "@/lib/year";
import { DecideButtons, NominateDialog, WithdrawButton } from "./nomination-forms";

type Status = NominationRow["nomination"]["status"];
const STATUS: Record<Status, { label: string; color: ChipColor }> = {
  open: { label: "With the ExCom", color: "sky" },
  awarded: { label: "Won the award", color: "amber" },
  declined: { label: "Not chosen", color: "zinc" },
};

const titleOf = (key: string) => AWARD_CATEGORIES.find((c) => c.key === key)?.title ?? "Award";

/**
 * Names put forward for the yearly awards. A member sees the awards and their own nominations. The
 * SB ExCom also sees everyone's, one card for each person and award, and decides there.
 */
export async function Nominations({ branch, userId, isAdmin, isOwner, awards }: { branch: { id: string; yearStartMonth: number }; userId: string; isAdmin: boolean; isOwner: boolean; awards: Awaited<ReturnType<typeof listAwards>> }) {
  const year = currentYear(branch.yearStartMonth);
  const [mine, everyone, people, prints] = await Promise.all([listMyNominations(branch.id, userId), isAdmin ? listNominations(branch.id) : [], awardPeople(branch.id, userId), isAdmin ? certificateNames(branch.id) : new Map<string, string>()]);
  const winnerOf = (title: string) => awards.find((a) => a.award.periodMonth == null && a.award.periodYear === year.start && a.award.title.toLowerCase() === title.toLowerCase());
  const open = everyone.filter((r) => r.nomination.status === "open");
  const decided = everyone.filter((r) => r.nomination.status !== "open");

  return (
    <div className="space-y-7">
      {isAdmin ? (
        <Section title="To decide">
          {open.length ? (
            <div className="space-y-3">
              {grouped(open).map((g) => (
                <NomineeCard key={g.key} rows={g.rows} startMonth={branch.yearStartMonth} thisYear={year.start} viewerId={userId} printsAs={prints.get(g.rows[0].nominee.id)} />
              ))}
            </div>
          ) : (
            <Card>
              <EmptyState art="trophy" title="Nothing to decide" description="Names people put forward for the yearly awards wait for you here." />
            </Card>
          )}
        </Section>
      ) : null}

      <Section title={`Awards for ${year.label}`} description="Know someone who earned one? Put their name forward and the SB ExCom decides.">
        <div className="grid gap-3 sm:grid-cols-2">
          {AWARD_CATEGORIES.map((c) => {
            const winner = winnerOf(c.title);
            return (
              <Card key={c.key} className="flex flex-col p-4">
                <h3 className="text-[15px]">{c.title}</h3>
                <p className="mb-3 mt-1 text-[13px] text-ink-secondary">{c.for}</p>
                <div className="mt-auto">
                  {winner ? (
                    <p className="break-words text-[13px] font-medium">Went to {fullName(winner.user)}.</p>
                  ) : isOwner ? (
                    <p className="text-[13px] text-ink-muted">Open for nominations.</p>
                  ) : people.length ? (
                    <NominateDialog branchId={branch.id} category={c.key} title={c.title} yearLabel={year.label} people={people} />
                  ) : (
                    <p className="text-[13px] text-ink-muted">There is nobody else in the branch yet.</p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </Section>

      {isOwner && !mine.length ? null : (
        <Section title="Your nominations">
          <Card>
            {mine.length ? (
              <ul className="divide-y divide-line">
                {mine.map(({ nomination, nominee }) => (
                  <li key={nomination.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3.5">
                    <div className="min-w-0 flex-1 basis-52">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="min-w-0 break-words text-[14px] font-semibold">{fullName(nominee)}</span>
                        <Badge color={STATUS[nomination.status].color} size="xs">
                          {STATUS[nomination.status].label}
                        </Badge>
                      </div>
                      <p className="text-[12.5px] text-ink-muted">
                        {titleOf(nomination.category)} · {awardPeriod(null, nomination.year, branch.yearStartMonth)}
                      </p>
                      <p className="mt-1 whitespace-pre-line break-words text-[13px] text-ink-secondary">{nomination.reason}</p>
                    </div>
                    {nomination.status === "open" ? <WithdrawButton nominationId={nomination.id} name={fullName(nominee)} /> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-5 text-[13px] text-ink-secondary">You have not nominated anyone yet.</p>
            )}
          </Card>
        </Section>
      )}

      {decided.length ? (
        <details className="group">
          <summary className={buttonVariants({ variant: "outline", size: "sm", className: "cursor-pointer select-none marker:content-none [&::-webkit-details-marker]:hidden" })}>
            {pluralize(grouped(decided).length, "past decision")}
          </summary>
          <Card className="mt-3">
            <ul className="divide-y divide-line">
              {grouped(decided).map(({ key, rows: [first, ...rest] }) => (
                <li key={key} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-[13px]">
                  <span className="min-w-0 flex-1 basis-44 break-words">
                    <span className="font-semibold">{fullName(first.nominee)}</span>
                    <span className="text-ink-muted">
                      {" "}
                      · {titleOf(first.nomination.category)} · {awardPeriod(null, first.nomination.year, branch.yearStartMonth)}
                      {rest.length ? ` · ${pluralize(rest.length + 1, "nomination")}` : ""}
                    </span>
                  </span>
                  <Badge color={STATUS[first.nomination.status].color} size="xs">
                    {STATUS[first.nomination.status].label}
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>
        </details>
      ) : null}
    </div>
  );
}

/** One group for each person, award and year, in the order the awards are listed. */
function grouped(rows: NominationRow[]) {
  const groups = new Map<string, NominationRow[]>();
  for (const r of rows) {
    const key = [r.nomination.year, r.nomination.category, r.nominee.id, r.nomination.status].join(":");
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const order = (r: NominationRow) => AWARD_CATEGORIES.findIndex((c) => c.key === r.nomination.category);
  return [...groups]
    .map(([key, list]) => ({ key, rows: list }))
    .sort((a, b) => b.rows[0].nomination.year - a.rows[0].nomination.year || order(a.rows[0]) - order(b.rows[0]) || b.rows.length - a.rows.length);
}

function NomineeCard({ rows, startMonth, thisYear, viewerId, printsAs }: { rows: NominationRow[]; startMonth: number; thisYear: number; viewerId: string; printsAs?: string }) {
  const { nominee, nomination } = rows[0];
  const title = titleOf(nomination.category);
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <Avatar user={nominee} size="md" />
        <div className="min-w-0 flex-1">
          <Link href={`/u/${nominee.handle ?? nominee.id}`} className="inline-flex min-h-[24px] max-w-full items-center text-[15px] font-semibold hover:text-primary-text touch:min-h-10">
            <span className="line-clamp-2 break-words">{fullName(nominee)}</span>
          </Link>
          <p className="text-[12.5px] text-ink-muted">
            {[title, nomination.year === thisYear ? null : awardPeriod(null, nomination.year, startMonth), pluralize(rows.length, "nomination")].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.nomination.id} className="rounded-xl bg-raised/70 px-3 py-2 text-[13px]">
            <p className="whitespace-pre-line break-words text-ink-secondary">{r.nomination.reason}</p>
            <p className="mt-0.5 break-words text-[12px] text-ink-muted">{fullName(r.by)}</p>
          </li>
        ))}
      </ul>
      {nominee.id === viewerId ? (
        <p className="text-[13px] text-ink-muted">Someone else on the ExCom has to decide about you.</p>
      ) : (
        <DecideButtons nominationId={nomination.id} name={fullName(nominee)} title={title} printsAs={printsAs} />
      )}
    </Card>
  );
}
