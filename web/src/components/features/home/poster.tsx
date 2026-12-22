/* eslint-disable @next/next/no-img-element */
"use client";

import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";

/** The poster on a banner. Tapping it opens the whole picture, because posters are full of small print. */
export function Poster({ src, title }: { src: string; title: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" aria-label={`See the poster: ${title}`} className="relative w-24 shrink-0 self-stretch overflow-hidden rounded-2xl bg-raised shadow-[var(--shadow-lift)] sm:w-36">
          <img src={src} alt="" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 size-full object-cover" />
        </button>
      </DialogTrigger>
      <DialogContent title={title} size="lg">
        <img src={src} alt={`Poster: ${title}`} className="mx-auto max-h-[72dvh] w-auto max-w-full rounded-2xl" />
      </DialogContent>
    </Dialog>
  );
}
