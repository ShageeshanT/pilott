import type { NextRequest } from "next/server";
import { redirect } from "next/navigation";
import type { User } from "@/db/schema";
import { createSession, destroySession } from "@/lib/auth";
import { googleSignIn } from "@/lib/auth-mode";
import { finishGoogle, type GooglePage, type GoogleProblemCode } from "@/lib/google";
import { provisionOutsideUser } from "@/lib/outside-user";
import { safeNext } from "@/lib/safe-next";

export const dynamic = "force-dynamic";

function back(problem: GoogleProblemCode, from: GooglePage, next: string): never {
  const query = new URLSearchParams({ google: problem, ...(next && from === "login" ? { next } : {}) });
  redirect(`/${from}?${query}`);
}

/** Google sends the browser back here. New people get an account, matched to the roster by email. */
export async function GET(request: NextRequest) {
  if (googleSignIn() !== "direct") redirect("/login");
  const done = await finishGoogle(request.nextUrl.searchParams);
  if (!done.ok) back(done.problem, done.from, done.next);

  let user: User | null;
  try {
    user = await provisionOutsideUser(done.identity, "googleId");
  } catch (err) {
    console.error("[google] could not open the account:", err);
    back("failed", "login", done.next);
  }
  if (!user) back("taken", "login", done.next);

  await destroySession();
  await createSession(user.id);
  redirect(user.onboardedAt ? safeNext(done.next, "/") : "/welcome");
}
