"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { studentBranches } from "@/db/schema";
import { fail, idOf, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth";
import { getBranchSubscription, subscriptionEntitled } from "@/lib/billing";
import { canManageBranch } from "@/lib/permissions";
import { appOrigin, polarClient, polarProductId, polarState } from "@/lib/polar";

async function manageableBranch(branchId: string) {
  const me = await requireUser();
  const db = await getDb();
  const [branch] = await db.select().from(studentBranches).where(eq(studentBranches.id, branchId)).limit(1);
  if (!branch || !canManageBranch(me, branch.id)) return { error: fail("Only the branch ExCom can manage billing.") as ActionState, me: null, branch: null };
  if (polarState() !== "ready") return { error: fail("Add the Polar access token, webhook secret, and product id first."), me: null, branch: null };
  return { error: null, me, branch };
}

/** Opens Polar checkout for this branch. The branch id is the Polar customer id. */
export async function startBranchCheckout(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const branchId = idOf(fd, "branchId");
  const { error, me, branch } = await manageableBranch(branchId);
  if (error || !me || !branch) return error ?? fail("That branch was not found.");
  // The button is hidden once the branch is paid up; a second checkout would start a second bill.
  if (subscriptionEntitled(await getBranchSubscription(branch.id))) return fail("This branch already has an active subscription. Use Manage billing to change it.");
  const origin = appOrigin();
  try {
    const checkout = await polarClient().checkouts.create({
      products: [polarProductId()],
      external_customer_id: branch.id,
      customer_email: me.email,
      customer_name: `${me.firstName} ${me.lastName}`.trim() || me.email,
      success_url: `${origin}/b/${branch.slug}/settings?billing=success`,
      return_url: `${origin}/b/${branch.slug}/settings`,
    });
    redirect(checkout.url);
  } catch (err) {
    if (isRedirect(err)) throw err;
    console.error("[polar] checkout:", err);
    return fail("Polar could not start checkout just now.");
  }
}

/** Opens the Polar customer portal so the ExCom can update the card or cancel. */
export async function openBillingPortal(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const branchId = idOf(fd, "branchId");
  const { error, branch } = await manageableBranch(branchId);
  if (error || !branch) return error ?? fail("That branch was not found.");
  try {
    const session = await polarClient().customerSessions.create({
      external_customer_id: branch.id,
      return_url: `${appOrigin()}/b/${branch.slug}/settings`,
    });
    redirect(session.customer_portal_url);
  } catch (err) {
    if (isRedirect(err)) throw err;
    console.error("[polar] portal:", err);
    return fail("Subscribe first, then the billing portal is available.");
  }
}

function isRedirect(err: unknown) {
  return typeof err === "object" && err !== null && "digest" in err && String((err as { digest?: string }).digest).startsWith("NEXT_REDIRECT");
}
