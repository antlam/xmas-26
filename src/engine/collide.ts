export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Axis-aligned bounding-box overlap, with optional shrink to make hits feel fair. */
export function hits(a: Box, b: Box, shrink = 0): boolean {
  return (
    a.x + shrink < b.x + b.w - shrink &&
    a.x + a.w - shrink > b.x + shrink &&
    a.y + shrink < b.y + b.h - shrink &&
    a.y + a.h - shrink > b.y + shrink
  );
}
