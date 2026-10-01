import * as React from "react";

/**
 * The paper plane from the mark, drawn flat and pointing right so it can ride a path
 * (`rotate="auto"` in an SVG motion, or a straight route strip). Warm fold on top, cool below.
 */
export function PlaneGlyph({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden className={className}>
      <PlaneShape />
    </svg>
  );
}

/** The two folds on their own, for use inside a larger SVG. */
export function PlaneShape() {
  // Gradient ids must be unique per instance: several planes can be on one page.
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <>
      <defs>
        <linearGradient id={`pw${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff8a1a" />
          <stop offset="100%" stopColor="#ffe03d" />
        </linearGradient>
        <linearGradient id={`pc${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1fe0d3" />
          <stop offset="100%" stopColor="#2f6bff" />
        </linearGradient>
      </defs>
      <path d="M11 0 L-9 -8 L-4.5 0 Z" fill={`url(#pw${id})`} />
      <path d="M11 0 L-4.5 0 L-9 8 Z" fill={`url(#pc${id})`} />
    </>
  );
}
