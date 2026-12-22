import { Clock, HeartHandshake, Layers, Megaphone, Star } from "lucide-react";
import type { VolunteerRecord } from "@/data/volunteering";
import type { PastPosition } from "@/db/schema";
import { Badge } from "@/components/ui/badge";
import type { ChipColor } from "@/lib/constants";

type Earned = { label: string; why: string; color: ChipColor; icon: React.ReactNode };

/** The highest step reached, or undefined below the first one. */
const reached = (n: number, steps: number[]) => steps.findLast((s) => n >= s);

/** Badges worked out from the record each time, so they are always true: finished events, verified hours and seats held. */
export function earnedBadges(record: VolunteerRecord, former: PastPosition[]): Earned[] {
  const out: Earned[] = [];
  const events = reached(record.past.length, [1, 5, 10, 25, 50]);
  if (events) out.push({ label: events === 1 ? "First event" : `${events} events`, why: events === 1 ? "Finished their first event" : `Finished ${events} events or more`, color: "sky", icon: <HeartHandshake /> });
  const hours = reached(record.insights.totalHours, [10, 25, 50, 100, 250]);
  if (hours) out.push({ label: `${hours} hours`, why: `${hours} verified hours or more`, color: "mint", icon: <Clock /> });
  if (record.past.some((e) => e.role === "Chair")) out.push({ label: "Chaired an event", why: "Was the Chair of a finished event", color: "amber", icon: <Megaphone /> });
  const led = record.past.some((e) => e.role === "Team lead") || record.standing.some((s) => s.kind === "team" && s.title === "Team lead") || former.some((p) => p.kind === "team");
  if (led) out.push({ label: "Led a team", why: "Leads or led a team", color: "cyan", icon: <Layers /> });
  const excom = record.standing.some((s) => s.kind !== "team") || former.some((p) => p.kind === "branch" || p.kind === "chapter");
  if (excom) out.push({ label: "Served on an ExCom", why: "Has or had a seat on the SB ExCom or a chapter's", color: "purple", icon: <Star /> });
  return out;
}

export function EarnedBadges({ badges }: { badges: Earned[] }) {
  if (!badges.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Badges">
      {badges.map((b) => (
        <li key={b.label}>
          <Badge color={b.color} title={b.why}>
            {b.icon} {b.label}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
