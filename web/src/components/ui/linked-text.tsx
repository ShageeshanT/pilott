import * as React from "react";
import { cn } from "@/lib/utils";

const LINK = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;

/** Text someone typed, with the web addresses in it as links. Long addresses wrap instead of running off the screen. */
export function LinkedText({ text, className }: { text: string; className?: string }) {
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const match of text.matchAll(LINK)) {
    // The full stop after an address ends the sentence, and a bracket around it closes the bracket.
    let url = match[0].replace(/[.,;:!?…]+$/, "");
    if (url.endsWith(")") && !url.includes("(")) url = url.slice(0, -1);
    if (url.length < 6) continue;
    out.push(text.slice(at, match.index));
    out.push(
      <a key={match.index} href={/^www\./i.test(url) ? `https://${url}` : url} target="_blank" rel="noopener noreferrer nofollow" className="text-primary-text underline underline-offset-2 hover:no-underline">
        {url}
      </a>,
    );
    at = match.index + url.length;
  }
  out.push(text.slice(at));
  return <span className={cn("wrap-anywhere", className)}>{out}</span>;
}
