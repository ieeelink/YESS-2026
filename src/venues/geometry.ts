import type { Point, Rect } from "./types.ts";

const cross = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const onSegment = (p: Point, a: Point, b: Point) => Math.abs(cross(a, b, p)) < 1e-6
  && p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0])
  && p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]);
export const inRect = (p: Point, [x, y, w, h]: Rect) => p[0] >= x && p[0] <= x + w && p[1] >= y && p[1] <= y + h;
export const onRect = (p: Point, r: Rect) => inRect(p, r) && (p[0] === r[0] || p[0] === r[0] + r[2] || p[1] === r[1] || p[1] === r[1] + r[3]);
export function insidePolygon(p: Point, polygon: Point[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j], b = polygon[i];
    if (onSegment(p, a, b)) return false;
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
export function crossesPolygon(a: Point, b: Point, polygon: Point[]) {
  if (insidePolygon(a, polygon) || insidePolygon(b, polygon) || insidePolygon([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], polygon)) return true;
  return polygon.some((c, i) => {
    const d = polygon[(i + 1) % polygon.length];
    return cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
  });
}
export const crossesRect = (a: Point, b: Point, [x, y, w, h]: Rect) => crossesPolygon(a, b, [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
