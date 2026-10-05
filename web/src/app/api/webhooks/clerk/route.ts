import type { NextRequest } from "next/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { clerkEnabled } from "@/lib/auth-mode";
import { detachClerkUser, identityFromClerkWebhook, provisionClerkUser } from "@/lib/clerk-user";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  if (!clerkEnabled()) return new Response("Clerk is not configured", { status: 404 });
  try {
    const evt = await verifyWebhook(req);
    if (evt.type === "user.deleted") {
      if (evt.data.id) await detachClerkUser(evt.data.id);
    } else if (evt.type === "user.created" || evt.type === "user.updated") {
      const identity = identityFromClerkWebhook(evt.data);
      if (identity) await provisionClerkUser(identity);
    }
    return new Response("ok");
  } catch (err) {
    console.error("[clerk] webhook:", err);
    return new Response("Invalid webhook", { status: 400 });
  }
}
