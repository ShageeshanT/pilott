import { redirect } from "next/navigation";
import { and, count, eq, gte, inArray, isNotNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { chapters, events, ieeeMembers, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { homeFor } from "@/lib/routing";
import { Landing } from "@/components/marketing/landing";

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect(await homeFor(user));

  const db = await getDb();
  const [[roster], [paid], [chapterRow], [upcoming], [accounts]] = await Promise.all([
    db.select({ n: count() }).from(ieeeMembers),
    db.select({ n: count() }).from(ieeeMembers).where(eq(ieeeMembers.status, "active")),
    db.select({ n: count() }).from(chapters),
    db
      .select({ n: count() })
      .from(events)
      .where(and(gte(events.startsAt, new Date()), inArray(events.status, ["approved", "planning", "scheduled"]))),
    db.select({ n: count() }).from(users).where(isNotNull(users.emailVerifiedAt)),
  ]);

  return <Landing stats={{ members: roster.n, paid: paid.n, chapters: chapterRow.n, upcoming: upcoming.n, accounts: accounts.n }} />;
}
