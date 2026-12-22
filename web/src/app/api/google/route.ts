import type { NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { googleSignIn } from "@/lib/auth-mode";
import { startGoogle } from "@/lib/google";
import { safeNext } from "@/lib/safe-next";

export const dynamic = "force-dynamic";

/** "Continue with Google": GET /api/google?next=/b/sliit&from=signup */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  if (googleSignIn() !== "direct") redirect("/login");
  redirect(await startGoogle(safeNext(searchParams.get("next"), ""), searchParams.get("from") === "signup" ? "signup" : "login"));
}
