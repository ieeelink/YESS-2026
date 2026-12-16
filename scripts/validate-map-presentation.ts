import { floorRoutePoints, roomTextLayout, routePresentationErrors } from "../src/venues/map-presentation.ts";
import { crossesPolygon, inPolygon } from "../src/venues/geometry.ts";
import { renderFloor } from "../src/venues/render-floor.ts";
import { findRoute } from "../src/venues/routing/route.ts";
import type { Floor, Graph } from "../src/venues/types.ts";

export const presentationCases=[
  ["B-101","B-104"],["A-109","A-303"],["A-109","A-304(a)"],["A-304(a)","B-104"],
  ["campus:gate","A-304(a)"],["C-201","F-100"],["G-304","B-303"],["H-101","F-100"],
  ["A-109","A-107"],["B-104","B-304(a)"]
] as const;

export function validateMapPresentation(floors:Floor[],graph:Graph):string[] {
  const errors:string[]=[];
  for (const floor of floors.filter(f=>f.hasPlan!==false)) {
    const rooms=[...floor.rooms,...floor.facilities].filter(r=>!r.sharedWith && !r.labelOnly && !r.washroomKind);
    for (let i=0;i<rooms.length;i++) {
      const a=roomTextLayout(rooms[i],floor).polygons;
      for (let j=i+1;j<rooms.length;j++) {
        const b=roomTextLayout(rooms[j],floor).polygons;
        if (a.some(p=>b.some(q=>inPolygon(p[0],q,false) || p.some((v,k)=>crossesPolygon(v,p[(k+1)%p.length],q)))))
          errors.push(`${floor.id}: overlapping labels ${rooms[i].id} / ${rooms[j].id}`);
      }
    }
    const keys=[...renderFloor(floor).matchAll(/data-corridor-label="([^"]+)"/g)].map(m=>m[1]);
    if (new Set(keys).size!==keys.length) errors.push(`${floor.id}: duplicate corridor labels`);
  }
  for (const [from,to] of presentationCases) {
    const result=findRoute(graph,from,to);
    if (result.status!=="ok") {errors.push(`${from} → ${to}: route ${result.status}`);continue;}
    for (const step of [...result.steps,...result.steps.flatMap(s=>s.inside ? [s.inside] : [])]) {
      const directions="directions" in step ? step.directions.join(" ") : "";
      if ("directions" in step && (/follow the highlighted path/i.test(directions) ||
        !/\b[A-Z]-\d|verandah|lobby|porch|passage|hallway|stairs|staircase|lift|block|road|walkway|entrance|gate/i.test(directions)))
        errors.push(`${from} → ${to}: directions lack a named landmark or use placeholder text`);
      if (step.mapRef==="campus") continue;
      const ref=step.mapRef, floor=floors.find(f=>f.block===ref.block && f.level===ref.floor);
      if (!floor || floor.hasPlan===false) {errors.push(`${from} → ${to}: no displayed floor plan`);continue;}
      const points=floorRoutePoints(floor,step);
      if (!points) {errors.push(`${from} → ${to}: ${floor.id} cannot be drawn safely`);continue;}
      for (const error of routePresentationErrors(floor,points,step)) errors.push(`${from} → ${to}: ${floor.id}: ${error}`);
    }
  }
  return errors;
}
