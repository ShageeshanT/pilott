import "server-only";
import { eq } from "drizzle-orm";
import { webhooks } from "@polar-sh/sdk/2027-01";
import { getDb } from "@/db/client";
import { billingEvents, branchSubscriptions, studentBranches, type BranchSubscription } from "@/db/schema";
import { polarProductId, polarState } from "@/lib/polar";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type PolarEvent = Awaited<ReturnType<typeof webhooks.validateEvent>>;

const SUBSCRIPTION_TYPES = new Set([
  "subscription.created",
  "subscription.updated",
  "subscription.active",
  "subscription.canceled",
  "subscription.uncanceled",
  "subscription.cycled",
  "subscription.revoked",
  "subscription.past_due",
]);

/** Active, trialing, a failed card still in grace, or canceled with time left on the period. */
export function subscriptionEntitled(row: BranchSubscription | null | undefined) {
  if (!row) return false;
  if (row.status === "active" || row.status === "trialing" || row.status === "past_due") return true;
  if (row.status === "canceled" && row.currentPeriodEnd && row.currentPeriodEnd.getTime() > Date.now()) return true;
  return false;
}

/**
 * New events are allowed when Polar is not configured, when this person is the Student Branch
 * account, or when the branch subscription is entitled. A half-set Polar config closes proposals.
 */
export async function branchMayCreateEvents(branchId: string, isOwner: boolean) {
  if (isOwner) return true;
  const state = polarState();
  if (state === "off") return true;
  if (state === "partial") return false;
  const db = await getDb();
  const [row] = await db.select().from(branchSubscriptions).where(eq(branchSubscriptions.branchId, branchId)).limit(1);
  return subscriptionEntitled(row);
}

export async function getBranchSubscription(branchId: string) {
  const db = await getDb();
  const [row] = await db.select().from(branchSubscriptions).where(eq(branchSubscriptions.branchId, branchId)).limit(1);
  return row ?? null;
}

function localStatus(type: string, polarStatus: string) {
  if (type === "subscription.revoked") return "revoked";
  if (type === "subscription.past_due") return "past_due";
  if (type === "subscription.canceled") return "canceled";
  if (type === "subscription.active" || type === "subscription.uncanceled") return "active";
  return polarStatus || "none";
}

/** Apply one verified Polar delivery. A repeated webhook id is ignored. */
export async function applyPolarEvent(event: PolarEvent, webhookId: string) {
  if (!webhookId) throw new Error("Missing webhook id");
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [claimed] = await tx
      .insert(billingEvents)
      .values({ eventId: webhookId, type: event.type })
      .onConflictDoNothing({ target: billingEvents.eventId })
      .returning({ id: billingEvents.id });
    if (!claimed || !SUBSCRIPTION_TYPES.has(event.type)) return;

    const data = event.data as {
      id: string;
      status: string;
      modified_at: string | null;
      current_period_start: string;
      current_period_end: string;
      cancel_at_period_end: boolean;
      canceled_at: string | null;
      ended_at: string | null;
      product_id: string;
      customer_id: string;
      customer: { external_id?: string | null; email?: string | null };
    };

    const expected = polarProductId();
    if (expected && data.product_id && data.product_id !== expected) return;

    const external = data.customer.external_id ?? "";
    let branchId: string | null = UUID.test(external) ? external : null;
    if (branchId) {
      const [branch] = await tx.select({ id: studentBranches.id }).from(studentBranches).where(eq(studentBranches.id, branchId)).limit(1);
      if (!branch) branchId = null;
    }
    if (!branchId) {
      const [bySub] = await tx.select({ branchId: branchSubscriptions.branchId }).from(branchSubscriptions).where(eq(branchSubscriptions.polarSubscriptionId, data.id)).limit(1);
      branchId = bySub?.branchId ?? null;
    }
    if (!branchId && data.customer_id) {
      const [byCustomer] = await tx
        .select({ branchId: branchSubscriptions.branchId })
        .from(branchSubscriptions)
        .where(eq(branchSubscriptions.polarCustomerId, data.customer_id))
        .limit(1);
      branchId = byCustomer?.branchId ?? null;
    }
    if (!branchId) return;

    const modified = new Date(data.modified_at ?? event.timestamp);
    const [existing] = await tx.select({ polarModifiedAt: branchSubscriptions.polarModifiedAt }).from(branchSubscriptions).where(eq(branchSubscriptions.branchId, branchId)).limit(1);
    if (existing?.polarModifiedAt && modified.getTime() < existing.polarModifiedAt.getTime()) return;

    const values = {
      polarCustomerId: data.customer_id,
      polarSubscriptionId: data.id,
      polarProductId: data.product_id,
      status: localStatus(event.type, data.status),
      currentPeriodStart: new Date(data.current_period_start),
      currentPeriodEnd: new Date(data.current_period_end),
      cancelAtPeriodEnd: data.cancel_at_period_end,
      canceledAt: data.canceled_at ? new Date(data.canceled_at) : null,
      endedAt: data.ended_at ? new Date(data.ended_at) : null,
      billingEmail: data.customer.email ?? null,
      polarModifiedAt: modified,
      updatedAt: new Date(),
    };
    await tx
      .insert(branchSubscriptions)
      .values({ branchId, ...values })
      .onConflictDoUpdate({ target: branchSubscriptions.branchId, set: values });
  });
}
