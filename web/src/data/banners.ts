import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { banners, events, type Event } from "@/db/schema";
import type { CurrentUser } from "@/lib/auth";
import { OPEN_EVENT_STATUSES } from "@/lib/constants";
import { eventTiming, joinDeadline, placeTotals, whyNotJoin, type EventLimit, type Place } from "@/lib/event-places";
import { canManageBranch, canManageEvent } from "@/lib/permissions";
import { dayKey } from "@/lib/time";
import { chapterIds, chapterNames, openPlaces } from "./events";
import type { getRegistry } from "./volunteering";

export type BannerEvent = Pick<Event, "id" | "title" | "type" | "startsAt" | "venue" | "isOnline">;

/** Where the reader stands with the event on a banner. */
export type BannerJoin = { kind: "open"; places: Place[] } | { kind: "on" } | { kind: "asked" } | { kind: "invited" } | { kind: "closed"; reason: string } | { kind: "none" };

export type HomeBanner = {
  key: string;
  /** Null for a call Pilott shows by itself, for an event that still has places to fill. */
  id: string | null;
  title: string;
  body: string | null;
  showUntil: string | null;
  image: string | null;
  event: BannerEvent | null;
  chapterNames: string[];
  deadline: { text: string; soon: boolean } | null;
  join: BannerJoin;
  canEdit: boolean;
};

/** An event a new banner can be about. */
export type BannerChoice = { id: string; title: string; lastDay: string | null };

/** The poster's address. It changes with every edit, so a browser never shows an old one. */
const posterUrl = (b: { id: string; updatedAt: Date }) => `/api/banner/${b.id}?v=${b.updatedAt.getTime().toString(36)}`;

const listed = { id: banners.id, eventId: banners.eventId, title: banners.title, body: banners.body, showUntil: banners.showUntil, hasImage: sql<boolean>`${banners.imageType} is not null`, updatedAt: banners.updatedAt };

/** The banner an officer posted for this event, when it still shows. For the event's own page. */
export async function bannerOf(eventId: string) {
  const db = await getDb();
  const [b] = await db.select(listed).from(banners).where(and(eq(banners.eventId, eventId), gte(banners.showUntil, dayKey()))).orderBy(desc(banners.createdAt)).limit(1);
  return b ? { id: b.id, eventId: b.eventId, title: b.title, body: b.body, showUntil: b.showUntil, image: b.hasImage ? posterUrl(b) : null } : null;
}

const AUTOMATIC = 4;

export function choiceOf(ev: Pick<Event, "id" | "title" | "joinBy" | "startsAt">): BannerChoice {
  return { id: ev.id, title: ev.title, lastDay: ev.joinBy ?? (ev.startsAt ? dayKey(ev.startsAt) : null) };
}

/**
 * The banners on one person's Home: the ones an officer posted, newest first, then a call for every
 * event that lists jobs with places left and this person could take. An event is never shown twice.
 */
export async function homeBanners(
  branchId: string,
  user: CurrentUser,
  /** Null for the branch account, which holds no seats itself. */
  registry: Awaited<ReturnType<typeof getRegistry>> | null,
  limit: EventLimit,
): Promise<{ banners: HomeBanner[]; choices: BannerChoice[] }> {
  const db = await getDb();
  const [posted, open, places] = await Promise.all([
    db
      .select(listed)
      .from(banners)
      .where(and(eq(banners.branchId, branchId), gte(banners.showUntil, dayKey())))
      .orderBy(desc(banners.createdAt)),
    db
      .select({
        event: {
          id: events.id,
          branchId: events.branchId,
          chapterId: events.chapterId,
          leadUserId: events.leadUserId,
          title: events.title,
          type: events.type,
          startsAt: events.startsAt,
          endsAt: events.endsAt,
          venue: events.venue,
          isOnline: events.isOnline,
          joinBy: events.joinBy,
        },
        chapterIds,
        chapterNames,
      })
      .from(events)
      .where(and(eq(events.branchId, branchId), inArray(events.status, OPEN_EVENT_STATUSES)))
      .orderBy(sql`coalesce(${events.joinBy}::timestamptz, ${events.startsAt}) asc nulls last`, asc(events.title)),
    openPlaces(branchId),
  ]);

  const ahead = new Map(open.filter((o) => eventTiming(o.event) !== "passed").map((o) => [o.event.id, o]));
  const on = new Set(registry?.registered.map((r) => r.event.id));
  const asked = new Set(registry?.requests.map((r) => r.event.id));
  const invited = new Set(registry?.invites.map((r) => r.event.id));
  const joinFor = (o: (typeof open)[number]): BannerJoin => {
    const id = o.event.id;
    if (!registry) return { kind: "none" };
    if (on.has(id)) return { kind: "on" };
    if (invited.has(id)) return { kind: "invited" };
    if (asked.has(id)) return { kind: "asked" };
    const jobs = places.get(id) ?? [];
    const blocked = whyNotJoin(o.event, jobs, limit);
    return blocked ? { kind: "closed", reason: blocked.title } : { kind: "open", places: jobs };
  };
  const about = (o: (typeof open)[number]) => {
    const { id, title, type, startsAt, venue, isOnline } = o.event;
    const by = joinDeadline(o.event.joinBy);
    return { event: { id, title, type, startsAt, venue, isOnline }, chapterNames: o.chapterNames, deadline: by && !by.passed ? { text: by.text, soon: by.soon } : null, join: joinFor(o) };
  };
  const manages = (o: (typeof open)[number]) => canManageEvent(user, { ...o.event, chapterIds: o.chapterIds });
  const admin = canManageBranch(user, branchId);

  const result: HomeBanner[] = [];
  const shown = new Set<string>();
  for (const b of posted) {
    const o = b.eventId ? ahead.get(b.eventId) : null;
    // Its event is over, cancelled or not approved any more.
    if (b.eventId && !o) continue;
    if (o) shown.add(o.event.id);
    result.push({
      key: b.id,
      id: b.id,
      title: b.title,
      body: b.body,
      showUntil: b.showUntil,
      image: b.hasImage ? posterUrl(b) : null,
      ...(o ? about(o) : { event: null, chapterNames: [], deadline: null, join: { kind: "none" } as const }),
      canEdit: admin || (!!o && manages(o)),
    });
  }

  let automatic = 0;
  for (const o of ahead.values()) {
    if (automatic === AUTOMATIC) break;
    const jobs = (places.get(o.event.id) ?? []).filter((p) => p.left > 0);
    if (shown.has(o.event.id) || !jobs.length) continue;
    const call = about(o);
    if (registry ? call.join.kind !== "open" : whyNotJoin(o.event, jobs, { count: 0, max: 0 })) continue;
    automatic++;
    const { left } = placeTotals(jobs);
    result.push({
      key: o.event.id,
      id: null,
      title: o.event.title,
      body: `${left} ${left === 1 ? "place" : "places"} left: ${jobs.slice(0, 3).map((j) => j.role).join(", ")}${jobs.length > 3 ? " and more" : ""}.`,
      showUntil: null,
      image: null,
      ...call,
      canEdit: false,
    });
  }

  return {
    banners: result,
    choices: [...ahead.values()].filter((o) => admin || manages(o)).map(({ event }) => choiceOf(event)),
  };
}
