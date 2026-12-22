import * as React from "react";
import Link from "next/link";
import { Art, type ArtName } from "@/components/ui/art";
import { cn } from "@/lib/utils";

/** The one thing most people open Pilott for, big enough that nobody has to look for it. */
export function HeroTile({ title, text, art, action }: { title: string; text: string; art: ArtName; action: React.ReactNode }) {
  return (
    <section className="card glow-tile relative flex min-h-52 overflow-hidden p-5 sm:min-h-60 sm:p-7 lg:min-h-full">
      <div aria-hidden className="dot-grid absolute inset-0 [mask-image:linear-gradient(100deg,transparent_30%,black)]" />
      <div className="relative z-10 flex max-w-[62%] flex-col items-start sm:max-w-[56%]">
        <h2 className="text-balance text-[1.45rem] leading-[1.15] sm:text-[1.85rem]">{title}</h2>
        <p className="mt-2 text-pretty text-[13.5px] text-ink-secondary sm:text-[14.5px]">{text}</p>
        <div className="mt-auto pt-5">{action}</div>
      </div>
      <Art name={art} eager sizes="(min-width: 640px) 300px, 190px" className="absolute -bottom-3 -right-5 size-44 sm:-bottom-6 sm:-right-3 sm:size-64 lg:size-72" />
    </section>
  );
}

export const tileClass = "card card-hover group/tile relative flex min-h-[8.75rem] w-full flex-col justify-end overflow-hidden bg-surface p-4 text-left sm:min-h-36";

export type TileProps = { title: string; text: string; art: ArtName; /** Something here waits for the reader. */ waiting?: boolean };

export function TileBody({ title, text, art, waiting }: TileProps) {
  return (
    <>
      <Art name={art} eager sizes="112px" className="absolute right-1.5 top-1.5 size-[72px] transition-transform duration-500 ease-[var(--ease-glide)] group-hover/tile:-translate-y-0.5 group-hover/tile:scale-105 sm:size-24" />
      <span className="relative block pr-1 text-[15px] font-semibold leading-tight tracking-[-0.01em]">{title}</span>
      <span className={cn("relative mt-1 flex items-center gap-1.5 text-[13px] leading-snug", waiting ? "font-medium text-accent-text" : "text-ink-secondary")}>
        {waiting ? <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" /> : null}
        {text}
      </span>
    </>
  );
}

export function ActionTile({ href, ...body }: { href: string } & TileProps) {
  return (
    <Link href={href} className={tileClass}>
      <TileBody {...body} />
    </Link>
  );
}
