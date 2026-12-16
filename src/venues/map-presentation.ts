import { crossesPolygon, distanceToBoundary, inPolygon, inShape, shapePoints } from "./geometry.ts";
import type { Box, Floor, Graph, Point, Room } from "./types.ts";
import type { RouteMap } from "./routing/route.ts";

const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const same=(a:Point,b:Point)=>distance(a,b)<.01;
const within=(p:Point,s:{box:Box;planPoints?:Point[]})=>inShape(p,s.box,s.planPoints);
export const orthogonal=(a:Point,b:Point)=>Math.abs(a[0]-b[0])<.01 || Math.abs(a[1]-b[1])<.01;
function accessRooms(endpoints:Room[],rooms:Room[]):Set<string> {
  const ids=new Set<string>();
  for (const endpoint of endpoints) {
    let id=endpoint.accessRoom ?? endpoint.sharedWith;
    while (id && !ids.has(id)) {
      ids.add(id);
      const room=rooms.find(r=>r.id===id);
      id=room?.accessRoom ?? room?.sharedWith;
    }
  }
  return ids;
}

// Measured door points can sit a few drawing units inside a slanted wall.
// Snap only these points to the nearest wall edge before routing outside it.
function doorAtWall(room:Room):Point {
  const d=room.door,wall=shapePoints(room.box,room.planPoints);
  const corner=wall.find(p=>Math.hypot(d[0]-p[0],d[1]-p[1])<=12);
  if (corner) return corner;
  if (!inPolygon(d,wall,false)) return d;
  let best:Point=d, normal:Point=[0,0], distance=Infinity;
  for (let i=0;i<wall.length;i++) {
    const a=wall[i],b=wall[(i+1)%wall.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    if (!len) continue;
    const t=Math.max(0,Math.min(1,((d[0]-a[0])*dx+(d[1]-a[1])*dy)/(len*len)));
    const q:Point=[a[0]+t*dx,a[1]+t*dy],dist=Math.hypot(d[0]-q[0],d[1]-q[1]);
    if (dist>=distance) continue;
    let nx=-dy/len,ny=dx/len;
    if (inPolygon([q[0]+nx,q[1]+ny],wall,false)) {nx=-nx;ny=-ny;}
    best=q;normal=[nx,ny];distance=dist;
  }
  return distance<=12 ? [best[0]+normal[0]*.05,best[1]+normal[1]*.05] : d;
}

// Room-centre links are useful to the graph. Draw a short perpendicular door
// stub so the visible route stays clear of the room's name.
function doorStub(room:Room,floor:Floor):Point {
  const d=doorAtWall(room), [x,y,w,h]=room.box, centre=room.labelPoint ?? [x+w/2,y+h/2];
  const length=Math.min(w,h)*.16;
  const options:Point[]=[[d[0]+length,d[1]],[d[0]-length,d[1]],[d[0],d[1]+length],[d[0],d[1]-length]];
  const labels=roomTextLayout(room,floor).polygons;
  const outline=shapePoints(room.box,room.planPoints);
  for (const p of options.filter(p=>within(p,room) && distanceToBoundary(p,outline)>2).sort((a,b)=>distance(a,centre as Point)-distance(b,centre as Point))) {
    for (const t of [1,.75,.5,.25,.1]) {
      const q:Point=[d[0]+(p[0]-d[0])*t,d[1]+(p[1]-d[1])*t];
      if (!labels.some(b=>crossesPolygon(d,q,b))) return q;
    }
  }
  return d;
}
function segmentInside(a:Point,b:Point,shapes:{box:Box;planPoints?:Point[]}[],tolerance=12):boolean {
  const count=Math.max(2,Math.ceil(distance(a,b)/12));
  for (let i=0;i<=count;i++) {
    const p:Point=[a[0]+(b[0]-a[0])*i/count,a[1]+(b[1]-a[1])*i/count];
    if (!shapes.some(s=>{
      if (within(p,s)) return true;
      const [x,y,w,h]=s.box;
      if (p[0]<x-tolerance || p[0]>x+w+tolerance || p[1]<y-tolerance || p[1]>y+h+tolerance) return false;
      return s.planPoints ? distanceToBoundary(p,s.planPoints)<=tolerance :
        Math.hypot(Math.max(x-p[0],0,p[0]-x-w),Math.max(y-p[1],0,p[1]-y-h))<=tolerance;
    })) return false;
  }
  return true;
}
function elbow(a:Point,b:Point,shapes:{box:Box;planPoints?:Point[]}[],walls:Point[][],depth=0):Point[]|undefined {
  const clear=(p:Point,q:Point)=>segmentInside(p,q,shapes) && !walls.some(w=>crossesPolygon(p,q,w));
  if (same(a,b)) return [a];
  if (orthogonal(a,b) && clear(a,b)) return [a,b];
  for (const mid of [[b[0],a[1]],[a[0],b[1]]] as Point[]) {
    if (clear(a,mid) && clear(mid,b)) return [a,mid,b];
  }
  // A slanted corridor can require several short right-angle segments.
  if (depth>=7 || distance(a,b)<2) return;
  const mid:Point=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  if (!shapes.some(s=>within(mid,s))) return;
  const left=elbow(a,mid,shapes,walls,depth+1),right=elbow(mid,b,shapes,walls,depth+1);
  return left && right ? [...left,...right.slice(1)] : undefined;
}
// Find a short rectilinear detour around a wall at a snapped junction.
function aroundWalls(a:Point,b:Point,shapes:{box:Box;planPoints?:Point[]}[],walls:Point[][]):Point[]|undefined {
  const margin=160, minX=Math.min(a[0],b[0])-margin,maxX=Math.max(a[0],b[0])+margin;
  const minY=Math.min(a[1],b[1])-margin,maxY=Math.max(a[1],b[1])+margin;
  const nearby=walls.filter(w=>w.some(([x,y])=>x>=minX && x<=maxX && y>=minY && y<=maxY));
  const xs=[a[0],b[0]],ys=[a[1],b[1]];
  for (const wall of nearby) for (const [x,y] of wall) {
    if (x>=minX && x<=maxX) xs.push(x-2,x+2);
    if (y>=minY && y<=maxY) ys.push(y-2,y+2);
  }
  for (const surface of shapes) for (const [x,y] of shapePoints(surface.box,surface.planPoints)) {
    if (x>=minX && x<=maxX && y>=minY && y<=maxY) {xs.push(x-2,x+2);ys.push(y-2,y+2);}
  }
  const xx=[...new Set(xs)].sort((a,b)=>a-b),yy=[...new Set(ys)].sort((a,b)=>a-b);
  if (xx.length*yy.length>2500) return;
  const id=(i:number,j:number)=>i+":"+j, start=id(xx.indexOf(a[0]),yy.indexOf(a[1])), end=id(xx.indexOf(b[0]),yy.indexOf(b[1]));
  const dist=new Map([[start,0]]),prev=new Map<string,string>(),queue=[start],used=new Set<string>();
  while (queue.length) {
    queue.sort((x,y)=>dist.get(y)!-dist.get(x)!);
    const key=queue.pop()!;if (used.has(key)) continue;used.add(key);
    if (key===end) {
      const path:Point[]=[];
      for (let k:string|undefined=key;k;k=prev.get(k)) {const [i,j]=k.split(":").map(Number);path.unshift([xx[i],yy[j]]);}
      return path;
    }
    const [i,j]=key.split(":").map(Number),p:Point=[xx[i],yy[j]];
    for (const [u,v] of [[i-1,j],[i+1,j],[i,j-1],[i,j+1]]) {
      if (u<0 || v<0 || u>=xx.length || v>=yy.length) continue;
      const q:Point=[xx[u],yy[v]],next=id(u,v),cost=dist.get(key)!+distance(p,q);
      if (used.has(next) || cost>=(dist.get(next) ?? Infinity) || !segmentInside(p,q,shapes) || walls.some(w=>crossesPolygon(p,q,w))) continue;
      dist.set(next,cost);prev.set(next,key);queue.push(next);
    }
  }
}
// Remove backtracking at a snapped stair join only when the direct segment
// remains on a mapped walking surface and clear of walls and labels.
function simplifyWalk(points:Point[],surfaces:{box:Box;planPoints?:Point[]}[],walls:Point[][]):Point[] {
  const result:Point[]=[];
  for (const point of points) {
    while (result.length>=2) {
      const a=result[result.length-2];
      if (!orthogonal(a,point) || !segmentInside(a,point,surfaces) || walls.some(w=>crossesPolygon(a,point,w))) break;
      result.pop();
    }
    if (!result.length || !same(result[result.length-1],point)) result.push(point);
  }
  return result;
}

function computeFloorRoutePoints(floor:Floor, route:RouteMap):Point[]|undefined {
  const input=route.polyline;
  if (!input.length) return [];
  const rooms=[...floor.rooms,...floor.toilets,...floor.facilities];
  const start=rooms.find(r=>r.id===route.startMarker.id), end=rooms.find(r=>r.id===route.endMarker.id);
  if (input.length===1) return [start ? doorStub(start,floor) : end ? doorStub(end,floor) : input[0]];
  const ps:Point[]=[...input];
  if (start) {
    ps[0]=doorAtWall(start);
    for (let i=1;i<ps.length && same(ps[i],start.door);i++) ps[i]=ps[0];
  }
  if (end) {
    ps[ps.length-1]=doorAtWall(end);
    for (let i=ps.length-2;i>=0 && same(ps[i],end.door);i--) ps[i]=ps[ps.length-1];
  }
  const accessIds=accessRooms([start,end].filter((r):r is Room=>Boolean(r)),rooms);
  const walkable=rooms.filter(r=>r.walkable);
  const surfaces=[...floor.corridors,...floor.stairs,...floor.lifts,...rooms.filter(r=>accessIds.has(r.id) || r.walkable)];
  const obstacles=[...rooms.filter(r=>!accessIds.has(r.id) && !r.walkable && !r.labelOnly && !r.sharedWith),
    ...floor.areas.filter(a=>a.kind==="room")].map(s=>shapePoints(s.box,s.planPoints));
  for (const room of rooms.filter(r=>accessIds.has(r.id) || walkable.includes(r))) obstacles.push(...roomTextLayout(room,floor).polygons);
  const walk=ps.filter((p,i)=>i===0 || i===ps.length-1 || !obstacles.some(w=>inPolygon(p,w,false)));
  const out:Point[]=[walk[0]];
  for (let i=1;i<walk.length;i++) {
    let segment=elbow(walk[i-1],walk[i],surfaces,obstacles);
    // Some confirmed joins meet across a small gap in the snapped outlines.
    // Only bridge short joins that stay clear of all room walls.
    if (!segment && distance(walk[i-1],walk[i])<=160) {
      const a=walk[i-1],b=walk[i];
      for (const mid of [[b[0],a[1]],[a[0],b[1]]] as Point[]) {
        if (segmentInside(a,mid,surfaces,50) && segmentInside(mid,b,surfaces,50) &&
          !obstacles.some(p=>crossesPolygon(a,mid,p) || crossesPolygon(mid,b,p))) {
          segment=[a,mid,b];break;
        }
      }
    }
    if (!segment) segment=aroundWalls(walk[i-1],walk[i],surfaces,obstacles);
    if (!segment) return; // Never draw across an unmeasured wall.
    for (const p of segment.slice(1)) if (!same(out[out.length-1],p)) out.push(p);
  }
  const path=simplifyWalk(out,surfaces,obstacles);
  if (start && !same(doorStub(start,floor),path[0])) path.unshift(doorStub(start,floor));
  if (end && !same(doorStub(end,floor),path[path.length-1])) path.push(doorStub(end,floor));
  return routePresentationErrors(floor,path,route).length ? undefined : path;
}
const routeDrawings=new WeakMap<RouteMap,WeakMap<Floor,Point[]|undefined>>();
export function floorRoutePoints(floor:Floor,route:RouteMap):Point[]|undefined {
  let cache=routeDrawings.get(route);
  if (!cache) {cache=new WeakMap();routeDrawings.set(route,cache);}
  if (!cache.has(floor)) cache.set(floor,computeFloorRoutePoints(floor,route));
  return cache.get(floor);
}
export interface RoomTextLayout {
  centre:Point; angle:number; font:number; primary:Point; secondary:{point:Point;text:string;size:number}[];
  boxes:Box[]; polygons:Point[][];
}
const textLayouts=new WeakMap<Room,RoomTextLayout>();
export function roomTextLayout(room:Room, floor:Floor):RoomTextLayout {
  const cached=textLayouts.get(room);
  if (cached) return cached;
  const unit=Math.max(1,floor.viewBox[2]/1200), [x,y,w,h]=room.box;
  const original=room.labelPoint ?? [x+w/2,y+h/2], angle=(room.labelAngle ?? 0)*Math.PI/180;
  const c=Math.cos(angle),s=Math.sin(angle), ps=shapePoints(room.box,room.planPoints);
  const us=ps.map(([x,y])=>x*c+y*s),vs=ps.map(([x,y])=>-x*s+y*c);
  const width=Math.max(...us)-Math.min(...us), height=Math.max(...vs)-Math.min(...vs);
  const text=room.printedLabel ?? room.label;
  const initialSize=Math.max(6*unit,Math.min(18*unit,(width-5*unit)/(text.length*.61),height/1.7));
  const hall=floor.labels.filter(l=>l.secondary && room.hallName && within(l.point,room));
  const named=Boolean(!room.source && room.hallName && w>=65 && h>=55);
  const build=(p:Point,size:number):RoomTextLayout & {fits:boolean}=>{
    const primary:Point=[p[0],p[1]-(hall.length || named ? size*.68 : 0)];
    const secondary=hall.map((l,i)=>({point:[p[0],p[1]+size*(.75+i*.95)] as Point,text:l.label,
      size:Math.min(size*.78,(width-8*unit)/(l.label.length*.62))}));
    if (named && !hall.length) secondary.push({point:[p[0],p[1]+size*.75],text:room.hallName!,size:size*.75});
    const rotate=(q:Point):Point=>[p[0]+(q[0]-p[0])*c-(q[1]-p[1])*s,p[1]+(q[0]-p[0])*s+(q[1]-p[1])*c];
    const labels=[{point:primary,width:Math.min(width,text.length*size*.62),height:size*1.1},
      ...secondary.map(l=>({point:l.point,width:l.text.length*l.size*.62,height:l.size*1.1}))];
    const boxes:Box[]=[],polygons:Point[][]=[];let fits=true;
    for (const l of labels) {
      const corners=([-1,1] as const).flatMap(dx=>([-1,1] as const).map(dy=>
        rotate([l.point[0]+dx*l.width/2,l.point[1]+dy*l.height/2])));
      if (!corners.every(q=>within(q,room) && distanceToBoundary(q,ps)>=unit)) fits=false;
      const xs=corners.map(q=>q[0]),ys=corners.map(q=>q[1]);
      polygons.push([corners[0],corners[1],corners[3],corners[2]]);
      boxes.push([Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)]);
    }
    return {centre:p,angle:room.labelAngle ?? 0,font:size,primary,secondary,boxes,polygons,fits};
  };
  const candidates:Point[]=[original];
  for (const i of [.5,.25,.75,.1,.9]) for (const j of [.5,.25,.75,.1,.9]) candidates.push([x+w*i,y+h*j]);
  candidates.sort((a,b)=>distance(a,original)-distance(b,original));
  let layout=build(original,initialSize);
  outer: for (const factor of [1,.9,.8,.7,.6]) for (const p of candidates) {
    const next=build(p,initialSize*factor);
    if (next.fits) {layout=next;break outer;}
  }
  textLayouts.set(room,layout);return layout;
}
export const roomLabelBounds=(room:Room,floor:Floor):Box[]=>roomTextLayout(room,floor).boxes;
export function routePresentationErrors(floor:Floor, points:Point[], route?:RouteMap):string[] {
  const errors:string[]=[], rooms=[...floor.rooms,...floor.toilets,...floor.facilities];
  const endpoints=route ? rooms.filter(r=>r.id===route.startMarker.id || r.id===route.endMarker.id) : [];
  const accessIds=accessRooms(endpoints,rooms);
  const surfaces=[...floor.corridors,...floor.stairs,...floor.lifts,...endpoints,...rooms.filter(r=>accessIds.has(r.id) || r.walkable)];
  const walls=[...rooms.filter(r=>!r.labelOnly && !r.sharedWith && !r.walkable && !accessIds.has(r.id)),
    ...floor.areas.filter(a=>a.kind==="room")];
  for (let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i];
    if (!orthogonal(a,b)) errors.push("diagonal route segment");
    if (route && !segmentInside(a,b,surfaces,50)) errors.push("route crosses an unmapped wall");
    if (route) for (const wall of walls) {
      const room=endpoints.find(r=>r.id===wall.id);
      const stub=room && ((i===1 && same(b,doorAtWall(room))) || (i===points.length-1 && same(a,doorAtWall(room))));
      if (!stub && crossesPolygon(a,b,shapePoints(wall.box,wall.planPoints))) errors.push("route crosses "+(wall.id ?? wall.label));
    }
    for (const room of rooms) if (!room.labelOnly && roomTextLayout(room,floor).polygons.some(p=>crossesPolygon(a,b,p)))
      errors.push("route covers "+room.id+" label");
  }
  return errors;
}
export function activeCampusEntries(graph:Graph, route?:RouteMap):Set<string> {
  if (!route || route.mapRef!=="campus") return new Set();
  return new Set([route.startMarker.id,route.endMarker.id].filter(id=>graph.entrances.some(e=>e.id===id)));
}
export function shapeCentre(room:Room):Point {
  const ps=shapePoints(room.box,room.planPoints);
  return [ps.reduce((n,p)=>n+p[0],0)/ps.length,ps.reduce((n,p)=>n+p[1],0)/ps.length];
}
