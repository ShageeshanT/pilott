import { and, asc, eq, exists, ilike, or, sql } from "drizzle-orm";
import { getBranchBySlug } from "@/data/branches";
import { getDb } from "@/db/client";
import { chapters, events, roleAssignments, teams, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { EVENT_STATUS_LABELS } from "@/lib/constants";
import { realPerson } from "@/lib/membership";
import { isInBranch } from "@/lib/permissions";
import { chapterShort, formatDate, fullName } from "@/lib/utils";

export type SearchHit = { kind: "event" | "person" | "team" | "chapter"; id: string; title: string; detail: string | null; href: string };

const LIMIT = 6;

/** Search box results for one branch: /api/search?branch=<slug>&q=<text>. Only what a member can open anyway. */
export async function GET(request: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "Sign in first" }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const q = (params.get("q") ?? "").trim().slice(0, 80);
  const branch = await getBranchBySlug(params.get("branch") ?? "");
  if (!branch || !isInBranch(me, branch.id)) return Response.json({ error: "Not found" }, { status: 404 });
  const headers = { "Cache-Control": "private, no-store" };
  if (q.length < 2) return Response.json({ hits: [] satisfies SearchHit[] }, { headers });

  // "%" and "_" mean something to LIKE; someone typing them means the character. Null bytes are refused by Postgres.
  const like = `%${q.replace(/\0/g, "").replace(/[\\%_]/g, "\\$&")}%`;
  const base = `/b/${branch.slug}`;
  const db = await getDb();
  const [eventRows, peopleRows, teamRows, chapterRows] = await Promise.all([
    db
      .select({ id: events.id, title: events.title, status: events.status, startsAt: events.startsAt })
      .from(events)
      .where(and(eq(events.branchId, branch.id), or(ilike(events.title, like), ilike(events.venue, like))))
      .orderBy(sql`${events.startsAt} desc nulls last`)
      .limit(LIMIT),
    db
      .select({ id: users.id, firstName: users.firstName, lastName: users.lastName, handle: users.handle, degreeProgram: users.degreeProgram })
      .from(users)
      .where(
        and(
          eq(users.isOwner, false),
          or(ilike(sql`${users.firstName} || ' ' || ${users.lastName}`, like), ilike(users.handle, like.replace("%@", "%"))),
          exists(db.select({ one: sql`1` }).from(roleAssignments).where(and(eq(roleAssignments.userId, users.id), eq(roleAssignments.branchId, branch.id), realPerson))),
        ),
      )
      .orderBy(asc(users.firstName), asc(users.lastName))
      .limit(LIMIT),
    db
      .select({ id: teams.id, name: teams.name, eventTitle: events.title })
      .from(teams)
      .leftJoin(events, eq(events.id, teams.eventId))
      .where(and(eq(teams.branchId, branch.id), ilike(teams.name, like)))
      .orderBy(asc(teams.name))
      .limit(LIMIT),
    db
      .select({ id: chapters.id, name: chapters.name, slug: chapters.slug })
      .from(chapters)
      .where(and(eq(chapters.branchId, branch.id), ilike(chapters.name, like)))
      .orderBy(asc(chapters.name))
      .limit(LIMIT),
  ]);

  const hits: SearchHit[] = [
    ...eventRows.map((e) => ({
      kind: "event" as const,
      id: e.id,
      title: e.title,
      detail: [EVENT_STATUS_LABELS[e.status], e.startsAt ? formatDate(e.startsAt) : null].filter(Boolean).join(" · "),
      href: `${base}/events/${e.id}`,
    })),
    ...peopleRows.map((p) => ({ kind: "person" as const, id: p.id, title: fullName(p), detail: p.degreeProgram ?? (p.handle ? `@${p.handle}` : null), href: `/u/${p.handle ?? p.id}` })),
    ...teamRows.map((t) => ({ kind: "team" as const, id: t.id, title: t.name, detail: t.eventTitle ?? "Standing team", href: `${base}/teams/${t.id}` })),
    ...chapterRows.map((c) => ({ kind: "chapter" as const, id: c.id, title: chapterShort(c.name), detail: "Chapter", href: `${base}/chapters/${c.slug}` })),
  ];
  return Response.json({ hits }, { headers });
}
