"use client";
/* eslint-disable @next/next/no-img-element */

import * as React from "react";

/**
 * Someone's photo, laid over their initials. A photo that is gone (a Google photo changes address when
 * its owner picks a new one) takes itself away, so the initials show instead of a broken picture.
 */
export function AvatarPhoto({ src }: { src: string }) {
  const [broken, setBroken] = React.useState<string | null>(null);
  // It may have failed before this script ran, and then no error event comes any more.
  const check = React.useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth === 0) setBroken(src);
  }, [src]);

  if (broken === src) return null;
  return (
    <img
      ref={check}
      src={src}
      alt=""
      // Google turns some requests away when they say which site they come from.
      referrerPolicy="no-referrer"
      onError={() => setBroken(src)}
      className="absolute inset-0 size-full rounded-full bg-surface object-cover"
      draggable={false}
    />
  );
}
