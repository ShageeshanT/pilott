import type { StandingSeat } from "@/data/volunteering";
import type { PastPosition } from "@/db/schema";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import type { ChipColor } from "@/lib/constants";
import { chapterShort, cn, formatDay } from "@/lib/utils";

const KIND: Record<StandingSeat["kind"], { label: string; color: ChipColor }> = {
  branch: { label: "SB ExCom", color: "indigo" },
  chapter: { label: "Chapter ExCom", color: "purple" },
  team: { label: "Team", color: "cyan" },
};

function term(from: string | null, to: string | null, now: boolean) {
  const f = from ? formatDay(from, "MMM yyyy") : null;
  const t = to ? formatDay(to, "MMM yyyy") : null;
  if (now && !t) return f ? `Since ${f}` : "Now";
  if (f && t) return f === t ? f : `${f} to ${t}`;
  return f ?? (t ? `Until ${t}` : null);
}

/** Seats held all year rather than for one event: the ones someone has now, then the ones they had before. */
export function Positions({ current, past, className }: { current: StandingSeat[]; past: PastPosition[]; className?: string }) {
  if (!current.length && !past.length) return null;
  const rows = [
    ...current.map((s) => ({ id: s.id, title: s.title, place: s.where, chapter: s.kind === "chapter", when: term(s.since, s.termEnd, true), badge: KIND[s.kind] })),
    ...past.map((p) => ({ id: p.id, title: p.title, place: p.place, chapter: p.kind === "chapter", when: term(p.startedOn, p.endedOn, false), badge: null })),
  ];
  return (
    <Card className={className}>
      <CardHeader title="Positions" />
      <ul className="divide-y divide-line pb-1.5">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5">
            <div className="min-w-0 flex-1 basis-44">
              <p className={cn("break-words text-[14px] font-semibold", !r.badge && "text-ink-secondary")}>{r.title}</p>
              <p className="break-words text-[12.5px] text-ink-muted">{[r.chapter ? chapterShort(r.place) : r.place, r.when].filter(Boolean).join(" · ")}</p>
            </div>
            <Badge color={r.badge?.color} size="xs" outline={!r.badge}>
              {r.badge?.label ?? "Before"}
            </Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
}
