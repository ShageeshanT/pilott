import "server-only";
import { cookies } from "next/headers";
import { safeNext } from "./safe-next";
import { SHARED_LINK_COOKIE } from "./shared-link-cookie";

/**
 * The page this person was trying to open before they had an account, once. Only ask for it when they
 * are in the branch: before that it would send them to the join page, and the link would be spent.
 */
export async function takeSharedLink(branchHome: string) {
  const store = await cookies();
  const saved = store.get(SHARED_LINK_COOKIE)?.value;
  if (!saved) return null;
  store.delete(SHARED_LINK_COOKIE);
  const path = safeNext(saved, "");
  return path.startsWith(`${branchHome}/`) ? path : null;
}
