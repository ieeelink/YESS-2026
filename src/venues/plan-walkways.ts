import { crossesPolygon, distanceToBoundary, inPolygon, shapePoints } from "./geometry.ts";
import type { Edge, Floor, Node, Point } from "./types.ts";

type Polygon = Point[];
export type WalkwayRepairs = Record<string,Point[] | null>;
const same=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.01;
function intersection(a:Point,b:Point,c:Point,d:Point):Point | undefined {
  const x=b[0]-a[0],y=b[1]-a[1],u=d[0]-c[0],v=d[1]-c[1],den=x*v-y*u;
  if (Math.abs(den)<1e-9) return;
  const t=((c[0]-a[0])*v-(c[1]-a[1])*u)/den, s=((c[0]-a[0])*y-(c[1]-a[1])*x)/den;
  if (t>=0 && t<=1 && s>=0 && s<=1) return [a[0]+t*x,a[1]+t*y];
}
const sides=(p:Polygon):[Point,Point][]=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
const onWalk=(p:Point,walk:Polygon[])=>walk.some(s=>inPolygon(p,s) || distanceToBoundary(p,s)<=12);
function covered(a:Point,b:Point,walk:Polygon[]):boolean {
  const cuts=[0,1],dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
  if (!den) return onWalk(a,walk);
  for (const p of walk) for (const [c,d] of sides(p)) {
    const hit=intersection(a,b,c,d);
    if (hit) cuts.push(((hit[0]-a[0])*dx+(hit[1]-a[1])*dy)/den);
  }
  cuts.sort((x,y)=>x-y);
  return cuts.slice(1).every((t,i)=>{
    const m=(t+cuts[i])/2;
    return onWalk([a[0]+m*dx,a[1]+m*dy],walk);
  });
}

// The graph uses measured wall and walking-surface geometry. Where a projected
// spine cuts a room, replace that edge with a path around the wall when the
// plan supports one. Unresolved connections remain unconfirmed.
export function repairPlanWalkways(floor:Floor,nodes:Map<string,Node>,edges:Edge[],firstEdge:number,
  cache:WalkwayRepairs, generated?:WalkwayRepairs):void {
  if (!floor.planSource) return;
  const rooms=[...floor.rooms,...floor.toilets,...floor.facilities]
    .filter(r=>!r.labelOnly && !r.sharedWith && !r.walkable)
    .map(r=>({id:r.id,poly:shapePoints(r.box,r.planPoints)}));
  for (const a of floor.areas) if (a.kind==="room") rooms.push({id:a.id ?? a.label,poly:shapePoints(a.box,a.planPoints)});
  const walk=[...floor.corridors,...floor.stairs,...floor.lifts]
    .filter(s=>s.source==="plan").map(s=>shapePoints(s.box,s.planPoints));
  const apply=(e:Edge,via:Point[] | null)=>{
    e.confirmed=false;
    if (!via) return;
    let last=e.from;
    for (const p of via) {
      const id=`walk:${floor.id}:${p.map(n=>Math.round(n*1000)/1000).join(",")}`;
      if (!nodes.has(id)) nodes.set(id,{id,label:"Walking passage",point:p,type:"junction",block:floor.block,floor:floor.id});
      edges.push({from:last,to:id,type:"corridor",confirmed:true});last=id;
    }
    edges.push({from:last,to:e.to,type:"corridor",confirmed:true});
  };
  const original=edges.slice(firstEdge);
  for (const e of original) {
    const a=nodes.get(e.from),b=nodes.get(e.to);
    if (!e.confirmed || e.type!=="corridor" || !a || !b || a.floor!==floor.id || b.floor!==floor.id ||
      a.type==="room" || b.type==="room") continue;
    const obstacles=rooms.filter(r=>e.from!==`door:${r.id}` && e.to!==`door:${r.id}`);
    const blocked=obstacles.filter(r=>crossesPolygon(a.point,b.point,r.poly));
    if (!blocked.length) continue;
    const key=JSON.stringify([floor.id,e.from,e.to]);
    if (!generated) {
      if (!(key in cache)) throw new Error(`Missing plan walkway repair ${key}. Run npm run maps:venues.`);
      apply(e,cache[key]);continue;
    }
    const valid=(p:Point,q:Point)=>covered(p,q,walk) && !obstacles.some(r=>crossesPolygon(p,q,r.poly));
    const limit=Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])*1.5+100;
    const candidates:Point[]=[a.point,b.point];
    const add=(p:Point)=>{
      if (Math.hypot(p[0]-a.point[0],p[1]-a.point[1])+Math.hypot(p[0]-b.point[0],p[1]-b.point[1])>limit) return;
      if (onWalk(p,walk) && !obstacles.some(r=>inPolygon(p,r.poly,false)) && !candidates.some(q=>same(p,q))) candidates.push(p);
    };
    for (const poly of [...walk,...obstacles.map(r=>r.poly)]) for (const p of poly) add(p);
    for (const r of blocked) for (const p of walk) for (const [u,v] of sides(r.poly))
      for (const [s,t] of sides(p)) { const hit=intersection(u,v,s,t); if (hit) add(hit); }
    const distance=candidates.map(()=>Infinity),prev=candidates.map(()=>-1),used=new Set<number>();
    distance[0]=0;
    while (used.size<candidates.length) {
      let i=-1;
      for (let j=0;j<candidates.length;j++) if (!used.has(j) && (i<0 || distance[j]<distance[i])) i=j;
      if (i<0 || !Number.isFinite(distance[i]) || i===1) break;
      used.add(i);
      for (let j=0;j<candidates.length;j++) {
        if (used.has(j) || j===i) continue;
        const d=distance[i]+Math.hypot(candidates[i][0]-candidates[j][0],candidates[i][1]-candidates[j][1]);
        if (d<distance[j] && valid(candidates[i],candidates[j])) { distance[j]=d;prev[j]=i; }
      }
    }
    if (!Number.isFinite(distance[1])) { generated[key]=null;apply(e,null);continue; }
    const path:number[]=[];
    for (let i=1;i!==0 && i>=0;i=prev[i]) path.unshift(i);
    const via=path.filter(i=>i!==1).map(i=>candidates[i]);
    generated[key]=via;apply(e,via);
  }
}
