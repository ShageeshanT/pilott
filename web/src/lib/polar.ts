import "server-only";
import { createPolar } from "@polar-sh/sdk/2027-01";

export type PolarState = "off" | "partial" | "ready";

function filled(name: string) {
  return Boolean(process.env[name]?.trim());
}

/** All three keys: billing is on. None: the app stays free. One or two: checkout and webhooks refuse to run. */
export function polarState(): PolarState {
  const n = ["POLAR_ACCESS_TOKEN", "POLAR_WEBHOOK_SECRET", "POLAR_PRODUCT_ID"].filter(filled).length;
  if (n === 0) return "off";
  if (n === 3) return "ready";
  return "partial";
}

export function polarProductId() {
  return process.env.POLAR_PRODUCT_ID?.trim() ?? "";
}

export function polarWebhookSecret() {
  return process.env.POLAR_WEBHOOK_SECRET?.trim() ?? "";
}

export function polarClient() {
  const accessToken = process.env.POLAR_ACCESS_TOKEN?.trim();
  if (!accessToken) throw new Error("POLAR_ACCESS_TOKEN is not set");
  const environment = process.env.POLAR_SERVER === "production" ? "production" : "sandbox";
  return createPolar({ accessToken, environment });
}

export function appOrigin() {
  return (process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/$/, "");
}
