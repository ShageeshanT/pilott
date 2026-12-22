import { unstable_rethrow } from "next/navigation";
import type { ActionState } from "./action-state";

/**
 * Runs a server action from a button or a form. When the server can't be reached or breaks, the
 * person gets a message and keeps what they typed; without this the whole page would be replaced
 * by the error page. Redirects from the action still go through.
 */
export async function safely(call: () => Promise<ActionState>): Promise<ActionState> {
  try {
    return await call();
  } catch (err) {
    unstable_rethrow(err);
    console.error(err);
    return { ok: false, error: "Something went wrong on our side. Check if it was saved, then try again." };
  }
}
