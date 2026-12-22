"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Banners side by side: swipe on a phone, arrows with a mouse. Nothing moves by itself. */
export function BannerRail({ children }: { children: React.ReactNode }) {
  const rail = React.useRef<HTMLUListElement>(null);
  const count = React.Children.count(children);
  const [ends, setEnds] = React.useState({ start: true, end: count < 2 });

  React.useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const read = () => setEnds({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    read();
    el.addEventListener("scroll", read, { passive: true });
    const resized = new ResizeObserver(read);
    resized.observe(el);
    return () => {
      el.removeEventListener("scroll", read);
      resized.disconnect();
    };
  }, [count]);

  const move = (dir: 1 | -1) => {
    const el = rail.current;
    const step = (el?.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollBy({ left: dir * (step + 12), behavior: calm ? "auto" : "smooth" });
  };

  return (
    <div className="relative">
      <ul ref={rail} className="-mx-1 flex snap-x snap-mandatory scroll-px-1 gap-3 overflow-x-auto px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {children}
      </ul>
      {ends.start && ends.end ? null : (
        <div className="mt-2 hidden justify-end gap-1.5 md:flex">
          <Button variant="outline" size="icon-sm" aria-label="Previous banner" disabled={ends.start} onClick={() => move(-1)}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label="Next banner" disabled={ends.end} onClick={() => move(1)}>
            <ChevronRight />
          </Button>
        </div>
      )}
    </div>
  );
}
