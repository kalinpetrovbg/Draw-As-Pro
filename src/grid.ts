import type { Box, Pt, Side } from "./model";

export const defaultGrid = { size: 20, snap: false, dots: true };
export const gridKey = "draw-as-pro-grid-v1";
export const maxSize = 256;

export function loadGrid(): typeof defaultGrid {
  try {
    const value = JSON.parse(localStorage.getItem(gridKey) || "null");
    if (
      value &&
      Number.isInteger(value.size) &&
      value.size >= 1 &&
      value.size <= maxSize
    )
      return {
        size: value.size,
        snap: value.snap === true,
        dots: value.dots !== false,
      };
  } catch {
    // Storage can be unavailable in private browsing.
  }
  return defaultGrid;
}

export function snapPoint(p: Pt, size: number): Pt {
  return {
    x: Math.round(p.x / size) * size || 0,
    y: Math.round(p.y / size) * size || 0,
  };
}

// Keep the vector between group members, including items originally off the grid.
export function gridDelta(anchor: Pt, delta: Pt, size: number): Pt {
  const end = snapPoint({ x: anchor.x + delta.x, y: anchor.y + delta.y }, size);
  return { x: end.x - anchor.x, y: end.y - anchor.y };
}

export function newGridBox(b: Box, size: number): Box {
  const origin = snapPoint(b, size);
  return {
    ...origin,
    w: Math.max(Math.ceil(24 / size), Math.round(b.w / size)) * size,
    h: Math.max(Math.ceil(20 / size), Math.round(b.h / size)) * size,
  };
}

// Snap only the moving edges. A fixed edge can be off-grid in an existing document.
export function resizeOnGrid(
  b: Box,
  sides: Side[],
  delta: Pt,
  size: number,
): Box {
  let left = b.x,
    top = b.y,
    right = b.x + b.w,
    bottom = b.y + b.h;
  const nearest = (v: number) => Math.round(v / size) * size;
  const below = (v: number) => Math.floor(v / size) * size;
  const above = (v: number) => Math.ceil(v / size) * size;
  if (sides.includes("w"))
    left = Math.min(nearest(left + delta.x), below(right - 20));
  if (sides.includes("e"))
    right = Math.max(nearest(right + delta.x), above(left + 20));
  if (sides.includes("n"))
    top = Math.min(nearest(top + delta.y), below(bottom - 18));
  if (sides.includes("s"))
    bottom = Math.max(nearest(bottom + delta.y), above(top + 18));
  return {
    x: left,
    y: top,
    w: sides.includes("w") || sides.includes("e") ? right - left : b.w,
    h: sides.includes("n") || sides.includes("s") ? bottom - top : b.h,
  };
}
