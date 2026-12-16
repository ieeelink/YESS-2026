import type { Box, Point } from "./types.ts";

export function inBox(p: Point, [x, y, w, h]: Box): boolean {
  return p[0] >= x && p[0] <= x + w && p[1] >= y && p[1] <= y + h;
}

function cross(a: Point, b: Point, c: Point): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function onSegment(p: Point, a: Point, b: Point): boolean {
  return Math.abs(cross(a, b, p)) < 1e-7 && p[0] >= Math.min(a[0], b[0]) - 1e-7 &&
    p[0] <= Math.max(a[0], b[0]) + 1e-7 && p[1] >= Math.min(a[1], b[1]) - 1e-7 && p[1] <= Math.max(a[1], b[1]) + 1e-7;
}

function inside(p: Point, polygon: Point[]): boolean {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j], b = polygon[i];
    if (onSegment(p, a, b)) return false;
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) result = !result;
  }
  return result;
}
export function inPolygon(p: Point, polygon: Point[], boundary = true): boolean {
  return (boundary && polygon.some((a,i)=>onSegment(p,a,polygon[(i+1)%polygon.length]))) || inside(p,polygon);
}
export function inShape(p: Point, box: Box, points?: Point[]): boolean {
  return points?.length ? inPolygon(p,points) : inBox(p,box);
}
export function shapePoints([x,y,w,h]: Box, points?: Point[]): Point[] {
  return points?.length ? points : [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
}
export function distanceToBoundary(p:Point, polygon:Point[]):number {
  return Math.min(...polygon.map((a,i)=>{
    const b=polygon[(i+1)%polygon.length],dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
    const t=den ? Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)) : 0;
    return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
  }));
}

// Boundary contact is allowed. Test each interval between polygon intersections.
export function crossesPolygon(a: Point, b: Point, polygon: Point[]): boolean {
  const ts = [0, 1], dx = b[0] - a[0], dy = b[1] - a[1];
  for (let i = 0; i < polygon.length; i++) {
    const c = polygon[i], d = polygon[(i + 1) % polygon.length];
    const ex = d[0] - c[0], ey = d[1] - c[1], den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const cx = c[0] - a[0], cy = c[1] - a[1];
    const t = (cx * ey - cy * ex) / den, u = (cx * dy - cy * dx) / den;
    if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
  }
  ts.sort((x, y) => x - y);
  for (let i = 1; i < ts.length; i++) {
    const t = (ts[i - 1] + ts[i]) / 2;
    if (inside([a[0] + t * dx, a[1] + t * dy], polygon)) return true;
  }
  return false;
}

export function crossesBox(a: Point, b: Point, [x, y, w, h]: Box): boolean {
  return crossesPolygon(a, b, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
}
