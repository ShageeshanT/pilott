import { CreditCard } from "lucide-react";
import { openBillingPortal, startBranchCheckout } from "@/actions/billing";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/submit-button";
import type { BranchSubscription } from "@/db/schema";
import { subscriptionEntitled } from "@/lib/billing";
import type { PolarState } from "@/lib/polar";
import { formatDate } from "@/lib/utils";

function summary(state: PolarState, subscription: BranchSubscription | null) {
  if (state === "off") return "Payments are not connected. The branch works as usual until Polar keys are set.";
  if (state === "partial") return "Polar needs an access token, a webhook secret, and a product id before subscriptions can start.";
  if (!subscription || subscription.status === "none") return "Subscribe to Pilott Branch when you are ready to bill this student branch.";
  if (subscription.status === "active" || subscription.status === "trialing") {
    return subscription.currentPeriodEnd ? `Pilott Branch is active through ${formatDate(subscription.currentPeriodEnd)}.` : "Pilott Branch is active.";
  }
  if (subscription.status === "past_due") return "The last payment did not go through. Update the card to keep proposing events.";
  if (subscription.status === "canceled" && subscriptionEntitled(subscription)) {
    return `The subscription cancels on ${formatDate(subscription.currentPeriodEnd)}. The branch stays open until then.`;
  }
  if (subscription.status === "revoked") return "The subscription was revoked. Subscribe again to propose events.";
  return "This branch does not have an active Pilott subscription, so new events stay closed.";
}

export function BillingCard({
  branchId,
  state,
  subscription,
  notice,
}: {
  branchId: string;
  state: PolarState;
  subscription: BranchSubscription | null;
  notice?: string | null;
}) {
  const entitled = state === "off" || (state === "ready" && subscriptionEntitled(subscription));
  const showPortal = state === "ready" && Boolean(subscription?.polarCustomerId);
  const showSubscribe = state === "ready" && !entitled;

  return (
    <Card className="mt-4">
      <CardHeader title="Billing" description={summary(state, subscription)} icon={<CreditCard />} />
      <CardContent className="space-y-3 pt-0">
        {notice ? <p className="text-sm text-ink-secondary">{notice}</p> : null}
        {subscription?.billingEmail ? <p className="text-[13px] text-ink-muted">Billed to {subscription.billingEmail}</p> : null}
        {showSubscribe ? (
          <ActionForm action={startBranchCheckout} className="flex flex-wrap items-center gap-3">
            <input type="hidden" name="branchId" value={branchId} />
            <SubmitButton pendingText="Opening checkout…">Subscribe</SubmitButton>
            <FormError />
          </ActionForm>
        ) : null}
        {showPortal ? (
          <ActionForm action={openBillingPortal} className="flex flex-wrap items-center gap-3">
            <input type="hidden" name="branchId" value={branchId} />
            <SubmitButton variant="outline" pendingText="Opening portal…">
              Manage billing
            </SubmitButton>
            <FormError />
          </ActionForm>
        ) : null}
      </CardContent>
    </Card>
  );
}
