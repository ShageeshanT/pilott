import { CalendarDays, Hourglass, MapPin, Video } from "lucide-react";
import type { BannerChoice, HomeBanner } from "@/data/banners";
import { AskToVolunteerDialog } from "@/components/features/volunteer/event-dialogs";
import { Art, EVENT_ART } from "@/components/ui/art";
import { ButtonLink } from "@/components/ui/button";
import { Organisers } from "@/components/ui/chapter-logo";
import { LinkedText } from "@/components/ui/linked-text";
import { cn, formatDate } from "@/lib/utils";
import { BannerDialog } from "./banner-dialog";
import { BannerRail } from "./banner-rail";
import { Poster } from "./poster";

/** Calls for volunteers and notices, at the top of Home. */
export function Banners({ banners, choices, branchId, base, admin }: { banners: HomeBanner[]; choices: BannerChoice[]; branchId: string; base: string; admin: boolean }) {
  if (!banners.length) return null;
  const alone = banners.length === 1;
  return (
    <section aria-label="Calls and notices" className="mb-6">
      <BannerRail>
        {banners.map((b) => (
          <li key={b.key} className={cn("flex min-w-0 shrink-0 snap-start", alone ? "basis-full" : "basis-[90%] md:basis-[calc(50%-6px)]")}>
            <Banner banner={b} choices={choices} branchId={branchId} base={base} admin={admin} />
          </li>
        ))}
      </BannerRail>
    </section>
  );
}

function Banner({ banner: b, choices, branchId, base, admin }: { banner: HomeBanner; choices: BannerChoice[]; branchId: string; base: string; admin: boolean }) {
  const ev = b.event;
  const href = ev ? `${base}/events/${ev.id}` : null;
  const kicker = !ev ? "Notice" : b.join.kind === "open" || b.join.kind === "none" ? "Volunteers needed" : "Event";
  return (
    <article className="card glow-tile relative flex w-full gap-4 overflow-hidden p-4 sm:min-h-48 sm:p-5">
      <div className="relative z-10 flex min-w-0 flex-1 flex-col items-start">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] font-medium text-ink-secondary">
          {kicker}
          {b.chapterNames.length ? <Organisers chapters={b.chapterNames} size="xs" /> : null}
        </p>
        <h2 className="mt-1 line-clamp-2 text-balance wrap-anywhere text-[1.2rem] leading-[1.2] sm:text-[1.35rem]">{b.title}</h2>
        {/* A posted call has its own title, so the event is named here. */}
        {ev && b.id && ev.title !== b.title ? (
          <p className="mt-0.5 line-clamp-1 wrap-anywhere text-[13.5px] font-medium text-ink-secondary">{ev.title}</p>
        ) : null}
        {b.body ? (
          <p className="mt-1.5 line-clamp-3 text-[13.5px] text-ink-secondary">
            <LinkedText text={b.body} />
          </p>
        ) : null}
        {ev ? (
          <ul className="mt-2.5 flex flex-wrap gap-x-3.5 gap-y-1 text-[12.5px] text-ink-secondary [&_svg]:size-3.5 [&_svg]:shrink-0">
            <li className="inline-flex items-center gap-1.5">
              <CalendarDays /> {ev.startsAt ? formatDate(ev.startsAt, "EEE d MMM, h:mm a") : "Date to be decided"}
            </li>
            {ev.isOnline || ev.venue ? (
              <li className="inline-flex min-w-0 max-w-full items-center gap-1.5">
                {ev.isOnline ? <Video /> : <MapPin />} {ev.isOnline ? "Online" : <LinkedText text={ev.venue!} className="line-clamp-2" />}
              </li>
            ) : null}
            {b.deadline ? (
              <li className={cn("inline-flex items-center gap-1.5", b.deadline.soon && "font-medium text-accent-text")}>
                <Hourglass /> {b.deadline.text}
              </li>
            ) : null}
          </ul>
        ) : null}
        {ev || b.canEdit ? (
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-3.5">
            {ev ? <Answer banner={b} href={href!} /> : null}
            {b.id && b.canEdit ? (
              <BannerDialog small branchId={branchId} choices={ev && !choices.some((c) => c.id === ev.id) ? [...choices, { id: ev.id, title: ev.title, lastDay: null }] : choices} admin={admin} banner={{ id: b.id, eventId: ev?.id ?? null, title: b.title, body: b.body, showUntil: b.showUntil, image: b.image }} />
            ) : null}
          </div>
        ) : null}
      </div>
      {b.image ? (
        <Poster src={b.image} title={b.title} />
      ) : (
        <Art name={ev ? EVENT_ART[ev.type] : "letter"} eager sizes="(min-width: 640px) 160px, 96px" className="-mb-2 -mr-2 size-24 self-end sm:size-40" />
      )}
    </article>
  );
}

/** The one thing to do about this event, for the person looking at it. */
function Answer({ banner, href }: { banner: HomeBanner; href: string }) {
  const { join, event } = banner;
  const see = (
    <ButtonLink href={href} variant="outline" size="lg">
      See the event
    </ButtonLink>
  );
  if (join.kind === "open") {
    return (
      <>
        <AskToVolunteerDialog eventId={event!.id} eventTitle={event!.title} places={join.places} label="Volunteer" size="lg" />
        <ButtonLink href={href} variant="ghost" size="lg">
          Details
        </ButtonLink>
      </>
    );
  }
  if (join.kind === "invited") {
    return (
      <ButtonLink href={`${href}#volunteers`} size="lg">
        Answer your invitation
      </ButtonLink>
    );
  }
  const note = join.kind === "on" ? "You're on this one" : join.kind === "asked" ? "You asked to join" : join.kind === "closed" ? join.reason : null;
  return (
    <>
      {see}
      {note ? <span className="text-[13px] font-medium text-ink-secondary">{note}</span> : null}
    </>
  );
}
