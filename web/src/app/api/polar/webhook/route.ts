import { webhooks } from "@polar-sh/sdk/2027-01";
import { applyPolarEvent } from "@/lib/billing";
import { polarState, polarWebhookSecret } from "@/lib/polar";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const state = polarState();
  if (state === "off") return new Response("Polar is not configured", { status: 404 });
  if (state !== "ready") return new Response("Polar is only partly configured", { status: 503 });
  const webhookId = req.headers.get("webhook-id") ?? "";
  if (!webhookId) return new Response("Missing webhook id", { status: 400 });
  const body = await req.text();
  const headers = Object.fromEntries(req.headers.entries());
  try {
    const event = await webhooks.validateEvent(body, headers, polarWebhookSecret());
    await applyPolarEvent(event, webhookId);
    return new Response("ok");
  } catch (err) {
    console.error("[polar] webhook:", err);
    return new Response("Invalid webhook", { status: 400 });
  }
}
