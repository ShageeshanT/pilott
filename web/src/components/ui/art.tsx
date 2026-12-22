/* eslint-disable @next/next/no-img-element */
import type { EventType } from "@/db/schema";
import { cn } from "@/lib/utils";

/** Papercraft pictures in public/art, each saved as a 192px and a 480px WebP. */
export type ArtName =
  | "plane"
  | "calendar"
  | "clock"
  | "letter"
  | "trophy"
  | "tasks"
  | "chart"
  | "people"
  | "empty"
  | "talk"
  | "workshop"
  | "visit"
  | "competition"
  | "webinar"
  | "outreach"
  | "social";

export const EVENT_ART: Record<EventType, ArtName> = {
  technical_session: "talk",
  workshop: "workshop",
  industry_visit: "visit",
  competition: "competition",
  webinar: "webinar",
  outreach: "outreach",
  social: "social",
  other: "plane",
};

/** Decoration only: whatever it stands for is always written next to it, so it has no alt text. */
export function Art({ name, className, sizes = "96px", eager }: { name: ArtName; className?: string; sizes?: string; eager?: boolean }) {
  return (
    <img
      src={`/art/${name}-192.webp`}
      srcSet={`/art/${name}-192.webp 192w, /art/${name}-480.webp 480w`}
      sizes={sizes}
      width={192}
      height={192}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      className={cn("pointer-events-none shrink-0 select-none object-contain", className)}
    />
  );
}
