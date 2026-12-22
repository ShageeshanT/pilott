import "server-only";
import { headers } from "next/headers";

/** This site's own address as the visitor typed it, for links that another service sends people back to. */
export async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
}
