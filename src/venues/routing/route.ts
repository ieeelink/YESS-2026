import type { Edge, Graph, Node, Point } from "../types.ts";
import { mapPlansFor } from "../graph.ts";
import { inShape } from "../geometry.ts";

export type RouteCategory = "same-floor" | "same-block" | "different-block" | "campus";
export type MapRef = { block: string; floor: number } | "campus";
export interface Marker { id: string; label: string }
export interface FloorChange { from: string; to: string; direction: "up" | "down"; viaStairId: string; mode: "stairs" | "lift" }
export interface RouteMap {
  mapRef: MapRef; polyline: Point[]; startMarker: Marker; endMarker: Marker; floorChange?: FloorChange;
}
export interface RouteStep extends RouteMap {
  index: number; title: string; kind: "floor" | "campus"; directions: string[]; inside?: RouteMap;
  floorMaps?:RouteMap[]; insideMaps?:RouteMap[];
}
export type RouteResult = {
  status: "ok"; category: RouteCategory; totalSteps: number; steps: RouteStep[];
  cost: number; nodes: Node[]; edges: Edge[];
} | { status: "unconfirmed" | "unreachable" };

interface Path { cost: number; nodes: Node[]; edges: Edge[] }
interface Index {
  nodes: Map<string, Node>;
  adjacent: Map<string, { node: Node; edge: Edge }[]>;
  floors: Map<string, Graph["floors"][number]>;
  plans: Map<string, NonNullable<ReturnType<typeof mapPlansFor>>[number]>;
  venues: Map<string,Graph["venues"][number]>;
}
const indexes = new WeakMap<Graph, Index>();
function indexFor(graph: Graph): Index {
  const cached = indexes.get(graph);
  if (cached) return cached;
  const nodes = new Map(graph.nodes.map(n => [n.id, n]));
  const adjacent: Index["adjacent"] = new Map();
  for (const e of graph.edges) {
    const a = nodes.get(e.from), b = nodes.get(e.to);
    if (!a || !b) continue;
    if (!adjacent.has(a.id)) adjacent.set(a.id, []);
    if (!adjacent.has(b.id)) adjacent.set(b.id, []);
    adjacent.get(a.id)!.push({ node: b, edge: e });
    adjacent.get(b.id)!.push({ node: a, edge: e });
  }
  const index = { nodes, adjacent, floors: new Map(graph.floors.map(f => [f.id, f])),
    plans:new Map((mapPlansFor(graph) ?? []).map(f=>[f.id,f])), venues:new Map(graph.venues.map(v=>[v.id,v])) };
  indexes.set(graph, index);
  return index;
}
function cost(e: Edge, a: Node, b: Node) {
  if (e.type === "stair") return 3;
  if (e.type === "lift") return 50;
  if (e.type === "passage") return 1/30;
  // Normalize schematic drawing units before applying the corridor/road multiplier.
  return Math.max(.01, Math.hypot(a.point[0]-b.point[0], a.point[1]-b.point[1]))/30;
}
// A binary heap keeps searches fast even when the campus contains many rooms.
class Queue {
  private items: { id: string; cost: number }[] = [];
  push(item: { id: string; cost: number }) {
    const a = this.items; a.push(item);
    let i = a.length-1;
    while (i > 0) {
      const p = (i-1)>>1;
      if (a[p].cost <= item.cost) break;
      a[i] = a[p]; i = p;
    }
    a[i] = item;
  }
  pop() {
    const a = this.items, first = a[0], last = a.pop();
    if (!a.length || !last) return first;
    let i = 0;
    while (i*2+1 < a.length) {
      let c = i*2+1;
      if (c+1 < a.length && a[c+1].cost < a[c].cost) c++;
      if (a[c].cost >= last.cost) break;
      a[i] = a[c]; i = c;
    }
    a[i] = last;
    return first;
  }
  get size() { return this.items.length; }
}
type Allowed = (edge: Edge, a: Node, b: Node) => boolean;
function shortest(index: Index, from: string, to: string, allowed: Allowed, unconfirmed = false): Path | undefined {
  const start = index.nodes.get(from), end = index.nodes.get(to);
  if (!start || !end) return;
  const queue = new Queue(), distance = new Map([[from, 0]]);
  const previous = new Map<string, { id: string; edge: Edge }>();
  queue.push({ id: from, cost: 0 });
  while (queue.size) {
    const current = queue.pop();
    if (current.cost !== distance.get(current.id)) continue;
    if (current.id === to) {
      const nodes = [end], edges: Edge[] = [];
      let id = to;
      while (id !== from) {
        const p = previous.get(id)!;
        edges.unshift(p.edge); id = p.id; nodes.unshift(index.nodes.get(id)!);
      }
      return { cost: current.cost, nodes, edges };
    }
    const a = index.nodes.get(current.id)!;
    for (const { node: b, edge: e } of index.adjacent.get(a.id) ?? []) {
      if ((!e.confirmed && !unconfirmed) || !allowed(e, a, b)) continue;
      const next = current.cost + cost(e, a, b);
      if (next >= (distance.get(b.id) ?? Infinity)) continue;
      distance.set(b.id, next); previous.set(b.id, { id: a.id, edge: e });
      queue.push({ id: b.id, cost: next });
    }
  }
}
function join(...paths: Path[]): Path {
  return { cost: paths.reduce((n,p) => n+p.cost,0),
    nodes: paths.flatMap((p,i) => i ? p.nodes.slice(1) : p.nodes),
    edges: paths.flatMap(p => p.edges) };
}
function reverse(p: Path): Path {
  return { cost: p.cost, nodes: [...p.nodes].reverse(), edges: [...p.edges].reverse() };
}
function portion(p: Path, first: number, last: number): Path {
  return { cost: 0, nodes: p.nodes.slice(first,last+1), edges: p.edges.slice(first,last) };
}
function indoor(index: Index, from: string, to: string, stepFree: boolean, unconfirmed = false, transfers=false): Path | undefined {
  const a = index.nodes.get(from), b = index.nodes.get(to);
  if (!a?.floor || !b?.floor || a.block !== b.block) return;
  const first = index.floors.get(a.floor)!, last = index.floors.get(b.floor)!;
  if (!first || !last) return;
  const same = a.floor === b.floor;
  const mode = stepFree ? "lift" : "stair";
  if (!same && stepFree && a.block !== "B") return;
  const shafts = same ? [""] : [...new Set([...index.nodes.values()]
    .filter(n => n.block === a.block && n.type === mode && n.shaft).map(n => n.shaft!))];
  let best: Path | undefined;
  for (const shaft of shafts) {
    const allowed: Allowed = (e, x, y) => {
      if (x.block !== a.block || y.block !== a.block || !x.floor || !y.floor) return false;
      if (e.type === "passage" || e.type === "road" || e.type === "walkway") return false;
      if (e.type === "stair" || e.type === "lift")
        return !same && e.type === mode && x.type === mode && y.type === mode && x.shaft === shaft && y.shaft === shaft;
      if (x.floor !== y.floor) return false;
      if (x.floor === a.floor || x.floor === b.floor) return true;
      return x.type === mode && y.type === mode && x.shaft === shaft && y.shaft === shaft;
    };
    const p = shortest(index, from, to, allowed, unconfirmed);
    if (p && (!best || p.cost < best.cost)) best = p;
  }
  if (!best && transfers && !same) {
    // A transfer on an intermediate floor is valid only along a drawn corridor.
    // Each individual vertical edge must still join the same shaft.
    best=shortest(index,from,to,(e,x,y)=>{
      if (x.block!==a.block || y.block!==a.block || !x.floor || !y.floor) return false;
      if (e.type==="passage" || e.type==="road" || e.type==="walkway") return false;
      const lx=index.floors.get(x.floor)!.level, ly=index.floors.get(y.floor)!.level;
      const low=Math.min(first.level,last.level), high=Math.max(first.level,last.level);
      if (lx<low || lx>high || ly<low || ly>high) return false;
      if (e.type==="stair" || e.type==="lift")
        return e.type===mode && x.type===mode && y.type===mode && x.shaft===y.shaft &&
          (last.level>first.level ? ly>lx : ly<lx);
      return lx===ly;
    },unconfirmed);
  }
  return best;
}
function entranceLink(index: Index, id: string, floorId: string, unconfirmed: boolean): Path | undefined {
  return shortest(index, id, floorId, (e,a,b) =>
    e.type === "passage" && ((a.id === id && b.id === floorId) || (b.id === id && a.id === floorId)), unconfirmed);
}
function campusPath(index: Index, from: string, to: string, unconfirmed = false): Path | undefined {
  return shortest(index, from, to, (e,a,b) => (e.type === "road" || e.type === "walkway") && !a.floor && !b.floor, unconfirmed);
}
function possibleButUnconfirmed(index: Index, from: string, to: string, stepFree: boolean) {
  // Diagnostic only. A path with uncertain or incompatible links is never displayed.
  return Boolean(shortest(index,from,to,e=>stepFree ? e.type!=="stair" : e.type!=="lift",true));
}

// SVG has a downward-positive Y axis, so a positive cross product is a right turn.
export function turnDirection(a: Point, b: Point, c: Point): "left" | "right" | "straight" {
  const cross = (b[0]-a[0])*(c[1]-b[1]) - (b[1]-a[1])*(c[0]-b[0]);
  const scale = Math.hypot(b[0]-a[0],b[1]-a[1]) * Math.hypot(c[0]-b[0],c[1]-b[1]);
  return !scale || Math.abs(cross) < scale*.2 ? "straight" : cross > 0 ? "right" : "left";
}
export function sideOfTravel(a: Point, b: Point, p: Point): "left" | "right" | "ahead" {
  const cross = (b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0]);
  return Math.abs(cross) < .001 ? "ahead" : cross > 0 ? "right" : "left";
}
function points(path: Path): Point[] {
  return path.nodes.map(n => n.point).filter((p,i,all) => !i || p[0] !== all[i-1][0] || p[1] !== all[i-1][1]);
}
function marker(n: Node): Marker {
  return { id: n.shaft ? n.block + ":" + n.type + ":" + n.shaft : n.id, label: n.shaft ? (n.type === "lift" ? "Lift" : "Stairs") : n.label };
}
function ref(index: Index, floor: string): MapRef {
  const f = index.floors.get(floor);
  if (!f) throw new Error("Missing floor " + floor);
  return { block: f.block, floor: f.level };
}
function floorName(index: Index, id: string) { return index.floors.get(id)?.label ?? id; }
function change(index: Index, a: Node, b: Node): FloorChange {
  return { from: a.floor!, to: b.floor!, direction: index.floors.get(a.floor!)!.level < index.floors.get(b.floor!)!.level ? "up" : "down",
    viaStairId: marker(a).id, mode: a.type === "lift" ? "lift" : "stairs" };
}
function vertical(p: Path): { first: number; last: number } | undefined {
  const changes = p.edges.map((e,i) => e.type === "stair" || e.type === "lift" ? i : -1).filter(i => i >= 0);
  return changes.length ? { first: changes[0], last: changes[changes.length-1]+1 } : undefined;
}
function changes(p: Path): { first: number; last: number }[] {
  const groups: {first:number;last:number}[]=[];
  for (let i=0;i<p.edges.length;i++) {
    if (p.edges[i].type!=="stair" && p.edges[i].type!=="lift") continue;
    const previous=groups[groups.length-1];
    if (previous && previous.last===i && p.nodes[previous.first].shaft===p.nodes[i].shaft) previous.last=i+1;
    else groups.push({first:i,last:i+1});
  }
  return groups;
}
function floorMap(index: Index, p: Path): RouteMap {
  return { mapRef: ref(index,p.nodes[0].floor!), polyline: points(p), startMarker: marker(p.nodes[0]), endMarker: marker(p.nodes[p.nodes.length-1]) };
}
// Keep each horizontal approach on its own floor, including transfers between
// staircases. Vertical travel is represented by the floor-change instruction.
function floorApproaches(index:Index,p:Path,includeEnd:boolean):RouteMap[] {
  const maps:RouteMap[]=[];
  let cursor=0;
  for (const g of changes(p)) {
    const map=floorMap(index,portion(p,cursor,g.first));
    map.floorChange=change(index,p.nodes[g.first],p.nodes[g.last]);
    maps.push(map);cursor=g.last;
  }
  if (includeEnd && cursor<p.nodes.length-1) maps.push(floorMap(index,portion(p,cursor,p.nodes.length-1)));
  return maps;
}
function campusMap(p: Path): RouteMap {
  return { mapRef: "campus", polyline: points(p), startMarker: marker(p.nodes[0]), endMarker: marker(p.nodes[p.nodes.length-1]) };
}
interface CorridorLeg { id:string; name:string; start:Point; end:Point; first:number; last:number }
const corridorLabel=/^(verandah|lobby|porch|passage|hallway)$/i;

// Use the graph's corridor centre lines for spoken directions. The drawn route
// also contains short door and stair connectors, which are not walking legs.
function corridorLegs(index:Index,p:Path):CorridorLeg[] {
  const plan=index.plans.get(p.nodes[0].floor ?? "");
  const corridorFor=(n:Node)=>{
    if (n.type!=="junction") return;
    if (!plan) return {id:n.label,name:n.label.toLowerCase()};
    const c=plan.corridors.find(c=>n.id.startsWith("junction:"+c.id+":"));
    if (!c || c.hidden) return;
    const printed=plan.labels.find(l=>corridorLabel.test(l.label) && inShape(l.point,c.box,c.planPoints) &&
      (!corridorLabel.test(c.label) || l.label.toLowerCase()===c.label.toLowerCase()));
    return {id:c.id,name:(printed?.label ?? (corridorLabel.test(c.label) ? c.label : "passage")).toLowerCase()};
  };
  const corridors=p.nodes.map(corridorFor), legs:CorridorLeg[]=[];
  for (let i=0;i+1<p.nodes.length;i++) {
    const a=corridors[i], b=corridors[i+1];
    if (!a || !b || a.id!==b.id || p.edges[i]?.type!=="corridor") continue;
    const start=p.nodes[i].point,end=p.nodes[i+1].point, last=legs[legs.length-1];
    if (last?.id===a.id && last.last===i) {last.end=end;last.last=i+1;}
    else legs.push({id:a.id,name:a.name,start,end,first:i,last:i+1});
  }
  return legs.filter(l=>Math.hypot(l.end[0]-l.start[0],l.end[1]-l.start[1])>.01);
}

function indoorDirections(index:Index,p:Path):string[] {
  const lines:string[]=[], plan=index.plans.get(p.nodes[0].floor ?? "");
  const target=p.nodes[p.nodes.length-1], legs=corridorLegs(index,p);
  const targetName=target.type==="stair" ? "the stairs" : target.type==="lift" ? "the lift" : target.label;
  if (p.nodes.length>1) lines.push(legs.length ? "Walk along the " + legs[0].name + "." : "Walk toward " + targetName + ".");
  const rooms=plan ? plan.rooms.filter(r=>!r.labelOnly && !r.sharedWith && !r.accessRoom && r.confirmed!==false) : undefined;
  const candidates=rooms ? rooms.map(r=>({node:index.nodes.get(r.id),corridor:r.corridor})) :
    [...index.nodes.values()].filter(n=>n.type==="room" && n.floor===p.nodes[0].floor).map(node=>({node,corridor:undefined}));
  const scale=Math.max(1,(plan?.viewBox[2] ?? 1200)/1200), seen=new Set<string>();
  for (let i=0;i<legs.length;i++) {
    const leg=legs[i], a=leg.start,b=leg.end, dx=b[0]-a[0],dy=b[1]-a[1], length=Math.hypot(dx,dy);
    const passed:{id:string;label:string;side:"left"|"right";order:number}[]=[];
    for (const {node:n,corridor} of candidates) {
      if (!n || n.id===p.nodes[0].id || n.id===target.id || seen.has(n.id) || (plan && corridor!==leg.id)) continue;
      const door=index.nodes.get("door:"+n.id);
      if (!door) continue;
      const t=((door.point[0]-a[0])*dx+(door.point[1]-a[1])*dy)/(length*length);
      // A room at either end is a starting/arrival landmark, not one to pass.
      if (t*length<=4*scale || (1-t)*length<=4*scale) continue;
      const distance=Math.hypot(door.point[0]-a[0]-t*dx,door.point[1]-a[1]-t*dy);
      if (!plan && distance>38*scale) continue;
      const side=sideOfTravel(a,b,n.point);
      if (side!=="ahead") passed.push({id:n.id,label:n.label,side,order:t});
    }
    const counts={left:0,right:0};
    const groups:{side:"left"|"right";labels:string[]}[]=[];
    for (const room of passed.sort((x,y)=>x.order-y.order)) {
      if (counts[room.side]>=2) continue;
      counts[room.side]++;
      seen.add(room.id);
      const group=groups[groups.length-1];
      if (group?.side===room.side) group.labels.push(room.label);
      else groups.push({side:room.side,labels:[room.label]});
    }
    for (const group of groups) lines.push("Pass " + group.labels.join(" and ") + " on your " + group.side + ".");
    const next=legs[i+1];
    if (next && p.nodes.slice(leg.last,next.first+1).every(n=>n.type==="junction")) {
      const vx=next.end[0]-next.start[0],vy=next.end[1]-next.start[1];
      const turn=turnDirection([0,0],[dx,dy],[dx+vx,dy+vy]);
      if (turn!=="straight") lines.push("Turn " + turn + " " + (leg.name===next.name ? "along" : "onto") + " the " + next.name + ".");
    }
  }
  if (target.type==="room" && p.nodes.length>1) {
    const hall=index.venues.get(target.id)?.hallName;
    lines.push("Enter " + target.label + (hall ? " ("+hall+")" : "") + ".");
  }
  return lines;
}
function directions(index: Index, p: Path, arrival: string, floorChange?: FloorChange, outdoor = false): string[] {
  const lines: string[] = [];
  if (outdoor) {
    const ps=points(p), turns:("left"|"right")[]=[];
    for (let i=1;i+1<ps.length;i++) {
      if (Math.hypot(ps[i][0]-ps[i-1][0],ps[i][1]-ps[i-1][1])<3 ||
        Math.hypot(ps[i+1][0]-ps[i][0],ps[i+1][1]-ps[i][1])<3) continue;
      const turn=turnDirection(ps[i-1],ps[i],ps[i+1]);
      if (turn!=="straight" && turns[turns.length-1]!==turn) turns.push(turn);
    }
    const walkway=p.edges.some(e=>e.type==="walkway"), road=p.edges.some(e=>e.type==="road");
    lines.push(walkway ? (road ? "Follow the campus road and walkway." : "Follow the walkway.") : "Follow the campus road.");
    for (const turn of turns) lines.push("Turn " + turn + " along the " + (walkway?"path":"road") + ".");
  } else lines.push(...indoorDirections(index,p));
  if (floorChange) lines.push("Take the " + floorChange.mode + " " + floorChange.direction + " to the " + floorName(index,floorChange.to) + ".");
  if (arrival) lines.push(arrival);
  return lines;
}
function step(index: Index, number: number, title: string, map: RouteMap, path: Path, arrival: string, outdoor = false): RouteStep {
  return { ...map, index: number, title: "Step " + number + " · " + title,
    kind: map.mapRef === "campus" ? "campus" : "floor",
    directions: directions(index,path,arrival,map.floorChange,outdoor) };
}
function travelDirections(index: Index, p: Path, arrival: string): string[] {
  const groups=changes(p);
  if (!groups.length) return directions(index,p,arrival);
  const lines:string[]=[];
  let cursor=0;
  for (const g of groups) {
    if (g.first>cursor) {
      const segment=portion(p,cursor,g.first);
      const heading=cursor ? "On the "+floorName(index,p.nodes[cursor].floor!) + ", " : "";
      const text=directions(index,segment,"");
      if (heading && text.length) text[0]=heading+text[0].charAt(0).toLowerCase()+text[0].slice(1);
      lines.push(...text);
    }
    const c=change(index,p.nodes[g.first],p.nodes[g.last]);
    lines.push("Take the "+c.mode+" "+c.direction+" to the "+floorName(index,c.to)+".");
    cursor=g.last;
  }
  if (cursor<p.nodes.length-1) lines.push(...directions(index,portion(p,cursor,p.nodes.length-1),arrival));
  else lines.push(arrival);
  return lines;
}
function result(category: RouteCategory, steps: RouteStep[], p: Path): RouteResult {
  return { status: "ok", category, totalSteps: steps.length, steps, cost: p.cost, nodes: p.nodes, edges: p.edges };
}
function sameBlock(index: Index, p: Path, destination: Node): RouteResult {
  const v = vertical(p)!;
  const first = portion(p,0,v.first), last = portion(p,v.last,p.nodes.length-1);
  const a = p.nodes[v.first], b = p.nodes[v.last], fc = change(index,a,b);
  const m1 = floorMap(index,first); m1.floorChange=fc; m1.endMarker=marker(a);
  const m2 = floorMap(index,last); m2.startMarker=marker(b);
  return result("same-block",[
    step(index,1,"Go to the " + floorName(index,b.floor!),m1,first,"You are now on the " + floorName(index,b.floor!) + "."),
    step(index,2,"Find " + destination.label,m2,last,"You have reached " + destination.label + ".")
  ],p);
}
function crossBlock(index: Index, graph: Graph, from: Node, to: Node, stepFree: boolean, unconfirmed = false) {
  const starts = from.floor ? graph.entrances.filter(e => e.block === from.block && e.floorEntry) : [undefined];
  const ends = to.floor ? graph.entrances.filter(e => e.block === to.block && e.floorEntry) : [undefined];
  let best: { all: Path; road: Path; start?: Path; end?: Path; startEntry?: Node; endEntry?: Node } | undefined;
  for (const s of starts) for (const t of ends) {
    let start: Path | undefined, end: Path | undefined, sl: Path | undefined, tl: Path | undefined;
    if (s?.floorEntry) {
      start=indoor(index,from.id,s.floorEntry,stepFree,unconfirmed,true);
      sl=entranceLink(index,s.id,s.floorEntry,unconfirmed);
      if (!start || !sl) continue;
      sl=reverse(sl);
    }
    if (t?.floorEntry) {
      end=indoor(index,t.floorEntry,to.id,stepFree,unconfirmed,true);
      tl=entranceLink(index,t.id,t.floorEntry,unconfirmed);
      if (!end || !tl) continue;
    }
    const road=campusPath(index,s?.id ?? from.id,t?.id ?? to.id,unconfirmed);
    if (!road) continue;
    const all=join(...(start && sl ? [start,sl] : []),road,...(tl && end ? [tl,end] : []));
    if (!best || all.cost < best.all.cost) best={all,road,start,end,
      startEntry:s ? index.nodes.get(s.id) : undefined,endEntry:t ? index.nodes.get(t.id) : undefined};
  }
  return best;
}
// A drawn inter-block passage is a last resort when no confirmed road route exists.
// Its two ends live in different floor coordinate systems, so each map stays local.
function passageRoute(index: Index, graph: Graph, from: Node, to: Node, stepFree: boolean, unconfirmed=false): RouteResult | undefined {
  if (!from.floor || !to.floor || from.block===to.block || stepFree) return;
  let best: { path: Path; start: Path; end: Path; a: Node; b: Node } | undefined;
  for (const e of graph.edges.filter(e=>e.type==="passage" && (e.confirmed || unconfirmed))) {
    const x=index.nodes.get(e.from), y=index.nodes.get(e.to);
    if (!x?.floor || !y?.floor || x.block===y.block) continue;
    const a=x.block===from.block ? x : y.block===from.block ? y : undefined;
    const b=a===x ? y : x;
    if (!a || b.block!==to.block || a.floor!==from.floor) continue;
    const start=indoor(index,from.id,a.id,false,unconfirmed), end=indoor(index,b.id,to.id,false,unconfirmed);
    if (!start || !end) continue;
    const path=join(start,{cost:1/30,nodes:[a,b],edges:[e]},end);
    if (!best || path.cost<best.path.cost) best={path,start,end,a,b};
  }
  if (!best) return;
  const {path,start,end,a,b}=best;
  const passage={id:"passage:"+a.id+":"+b.id,label:to.block+" Block entrance"};
  const firstMap=floorMap(index,start);firstMap.endMarker=passage;
  const v=vertical(end), ground=v ? portion(end,0,v.first) : portion(end,0,0);
  const landing=v ? portion(end,v.last,end.nodes.length-1) : end;
  const secondMap=floorMap(index,ground);secondMap.startMarker=passage;
  const thirdMap=floorMap(index,landing);
  if (v) {
    secondMap.endMarker=marker(end.nodes[v.first]);
    secondMap.floorChange=change(index,end.nodes[v.first],end.nodes[v.last]);
    thirdMap.startMarker=marker(end.nodes[v.last]);
  } else {secondMap.endMarker=passage;thirdMap.startMarker=passage;}
  const target=floorName(index,to.floor!);
  const second=step(index,2,"Go to the "+target,secondMap,ground,"You are now on the "+target+".");
  if (!v) second.directions=["Your hall is on the "+target+". No stairs needed.","You are now on the "+target+"."];
  return result("different-block",[
    step(index,1,"Go to "+to.block+" Block",firstMap,start,"You have reached "+to.block+" Block."),
    second,step(index,3,"Find "+to.label,thirdMap,landing,"You have reached "+to.label+".")
  ],path);
}
export function findRoute(graph: Graph, fromId: string, toId: string, stepFree = false): RouteResult {
  const index=indexFor(graph), from=index.nodes.get(fromId), to=index.nodes.get(toId);
  if (!from || !to) return { status: "unreachable" };
  if (from.floor && to.floor && from.block === to.block) {
    const p=indoor(index,fromId,toId,stepFree);
    if (p) {
      if (from.floor === to.floor) {
        const map=floorMap(index,p);
        const one=step(index,1,"Find " + to.label,map,p,"You have reached " + to.label + ".");
        one.title="Find " + to.label;
        return result("same-floor",[one],p);
      }
      if (vertical(p)) return sameBlock(index,p,to);
    }
    return { status: possibleButUnconfirmed(index,fromId,toId,stepFree) ? "unconfirmed" : "unreachable" };
  }
  if (!from.floor && !to.floor) {
    const p=campusPath(index,fromId,toId);
    if (p) return result("campus",[step(index,1,"Go to " + to.label,campusMap(p),p,"You have reached " + to.label + ".",true)],p);
    return { status: campusPath(index,fromId,toId,true) ? "unconfirmed" : "unreachable" };
  }
  const route=crossBlock(index,graph,from,to,stepFree);
  if (!route) {
    const passage=passageRoute(index,graph,from,to,stepFree);
    if (passage) return passage;
    return { status: possibleButUnconfirmed(index,fromId,toId,stepFree) ? "unconfirmed" : "unreachable" };
  }
  const { all, road, start, end, startEntry, endEntry }=route;
  const map=campusMap(road);
  const first=step(index,1,to.block ? "Go to " + to.block + " Block" : "Go to " + to.label,
    map,road,to.block ? "You have reached " + to.block + " Block." : "You have reached " + to.label + ".",true);
  if (start && startEntry) {
    const v=vertical(start);
    const visible=v ? portion(start,0,v.first) : start;
    const inside=floorMap(index,visible);
    inside.endMarker=v ? marker(start.nodes[v.first]) : marker(startEntry);
    const firstChange=changes(start)[0];
    if (firstChange) inside.floorChange=change(index,start.nodes[firstChange.first],start.nodes[firstChange.last]);
    first.inside=inside;
    if (v) {
      const maps=floorApproaches(index,start,true);
      maps[0]=inside;
      if (maps.length>1) first.insideMaps=maps;
    }
    const indoorLines=travelDirections(index,start,v ? "Exit " + from.block + " Block on the Ground floor." : "Exit " + from.block + " Block.");
    first.directions=[...indoorLines,...first.directions];
  }
  if (!end || !endEntry || !to.floor) {
    // For an outdoor destination, first exit the start block, then follow the road.
    if (start && startEntry) {
      const atExit: Path={cost:0,nodes:[startEntry],edges:[]};
      Object.assign(first,campusMap(atExit));
      first.title="Step 1 · Exit " + from.block + " Block";
      first.directions=travelDirections(index,start,"You have reached " + from.block + " Block entrance.");
    }
    const last=step(index,3,"Find " + to.label,campusMap({cost:0,nodes:[to],edges:[]}),
      {cost:0,nodes:[to],edges:[]},"You have reached " + to.label + ".",true);
    const middle=step(index,2,"Continue to " + to.label,campusMap(road),road,"You have reached " + to.label + ".",true);
    middle.startMarker=first.endMarker;
    last.startMarker=middle.endMarker;
    return result("different-block",[first,middle,last],all);
  }
  const v=vertical(end), entrance=end.nodes[0];
  const ground=v ? portion(end,0,v.first) : portion(end,0,0);
  const landing=v ? portion(end,v.last,end.nodes.length-1) : end;
  const groundMap=floorMap(index,ground);
  groundMap.startMarker=marker(endEntry);
  const lastMap=floorMap(index,landing);
  if (v) {
    const firstChange=changes(end)[0];
    groundMap.endMarker=marker(end.nodes[firstChange.first]);
    groundMap.floorChange=change(index,end.nodes[firstChange.first],end.nodes[firstChange.last]);
    lastMap.startMarker=marker(end.nodes[v.last]);
  } else {
    groundMap.endMarker=marker(endEntry); lastMap.startMarker=marker(endEntry);
  }
  const targetFloor=floorName(index,to.floor);
  const middle=step(index,2,v ? "Go to the " + targetFloor : "Go to the Ground Floor",groundMap,ground,
    v ? "You are now on the " + targetFloor + "." : "Your hall is on the Ground floor. No stairs needed.");
  if (v && changes(end).length>1) {
    middle.floorMaps=floorApproaches(index,portion(end,0,v.last),false);
    middle.floorMaps[0]=groundMap;
    middle.endMarker=marker(end.nodes[v.last]);
    middle.directions=travelDirections(index,portion(end,0,v.last),"You are now on the "+targetFloor+".");
  }
  if (!v) middle.directions=["Your hall is on the Ground floor. No stairs needed.","You are now on the Ground Floor."];
  const final=step(index,3,"Find " + to.label,lastMap,landing,"You have reached " + to.label + ".");
  // The campus entrance and floor entrance share an identity across map coordinate systems.
  if (!v && entrance.id === to.id) final.directions=["You have reached " + to.label + "."];
  return result("different-block",[first,middle,final],all);
}
export function nearestConfirmedNode(graph: Graph, from: string, targets: Set<string>, stepFree = false): string | undefined {
  let best: { id: string; cost: number } | undefined;
  for (const id of targets) {
    const route=findRoute(graph,from,id,stepFree);
    if (route.status === "ok" && (!best || route.cost < best.cost)) best={id,cost:route.cost};
  }
  return best?.id;
}
