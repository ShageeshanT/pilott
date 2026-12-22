import { CircleAlert } from "lucide-react";
import type { GoogleProblemCode } from "@/lib/google";

const sentences: Record<GoogleProblemCode, string> = {
  cancelled: "You closed Google before it finished. Try again, or use your email.",
  expired: "That Google sign-in took too long. Press the button once more.",
  unverified: "Google has not confirmed that email address yet. Confirm it with Google, or use your email here.",
  taken: "Another Google account is already linked to that email. Sign in with that one, or use your password.",
  failed: "Google didn't answer properly. Try again in a minute, or use your email.",
};

/** Why a Google sign-in came back without signing anyone in. */
export function GoogleProblem({ code }: { code: unknown }) {
  if (typeof code !== "string" || !Object.hasOwn(sentences, code)) return null;
  return (
    <p role="alert" className="mt-4 flex items-start gap-2 rounded-2xl bg-warning-soft px-3.5 py-2.5 text-[13px] text-warning-dark short:mt-2.5 short:py-2">
      <CircleAlert className="mt-0.5 size-4 shrink-0" />
      {sentences[code as GoogleProblemCode]}
    </p>
  );
}
