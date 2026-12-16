import { readFileSync } from "node:fs";
import { buildGraph } from "../src/venues/graph.ts";
import { crossesPolygon, distanceToBoundary, inShape, shapePoints } from "../src/venues/geometry.ts";
import { validateGeometry } from "./validate-geometry.ts";
import { validateMapPresentation } from "./validate-map-presentation.ts";
import { campus, floors } from "./load-venue-data.ts";
import type { Graph, Point } from "../src/venues/types.ts";

const errors: string[] = [];
const graph: Graph = buildGraph(floors, campus);
const nodes = new Map(graph.nodes.map(n => [n.id, n]));
const degree = new Map(graph.nodes.map(n => [n.id, 0]));
const floorById = new Map(floors.map(f => [f.id, f]));
const unique = (values: string[], name: string) => {
  const seen = new Set<string>();
  for (const id of values) { if (seen.has(id)) errors.push(`Duplicate ${name}: ${id}`); seen.add(id); }
};
unique(floors.map(f => f.id), "floor");
unique(graph.nodes.map(n => n.id), "node");
unique(graph.venues.map(v => v.id), "venue");
unique(campus.blocks.map(b => b.id), "block");
for (const floor of floors) {
  const corridors = new Map(floor.corridors.map(c => [c.id, c]));
  for (const room of [...floor.rooms, ...floor.toilets, ...floor.facilities]) {
    const c = corridors.get(room.corridor);
    if (!c) errors.push(`${room.id}: missing corridor ${room.corridor}`);
    else if (room.confirmed!==false && !room.accessRoom && !inShape(room.door,c.box,c.planPoints) &&
      distanceToBoundary(room.door,shapePoints(c.box,c.planPoints))>12) errors.push(`${room.id}: door outside corridor`);
    if (distanceToBoundary(room.door,shapePoints(room.box,room.planPoints))>2) errors.push(`${room.id}: door is not on room boundary`);
    if (room.accessRoom && ![...floor.rooms,...floor.facilities,...floor.toilets].some(r=>r.id===room.accessRoom))
      errors.push(`${room.id}: missing access room`);
    const node = nodes.get(room.id);
    if (!node || !inShape(node.point,room.box,room.planPoints)) errors.push(`${room.id}: venue node outside room`);
  }
}
for (const e of graph.edges) {
  const a = nodes.get(e.from), b = nodes.get(e.to);
  if (!a || !b) { errors.push(`Missing endpoint: ${e.from} -> ${e.to}`); continue; }
  degree.set(a.id, degree.get(a.id)! + 1); degree.set(b.id, degree.get(b.id)! + 1);
  if (e.type === "road" || e.type === "walkway") {
    for (const block of campus.blocks) if (crossesPolygon(a.point, b.point, block.polygon))
      errors.push(`Outdoor edge ${e.from} -> ${e.to} crosses ${block.id}`);
  }
  if (e.confirmed && e.type === "corridor" && a.floor && a.floor === b.floor && a.type !== "room" && b.type !== "room") {
    const floor = floorById.get(a.floor)!;
      for (const area of floor.areas.filter(a=>a.kind==="room")) {
        if (crossesPolygon(a.point,b.point,shapePoints(area.box,area.planPoints)))
          errors.push(`Corridor ${a.id} -> ${b.id} crosses ${area.label}`);
      }
    for (const room of [...floor.rooms, ...floor.toilets, ...floor.facilities]) {
      if (room.labelOnly || room.sharedWith || room.walkable || e.from === `door:${room.id}` || e.to === `door:${room.id}`) continue;
      if (crossesPolygon(a.point,b.point,shapePoints(room.box,room.planPoints))) errors.push(`Corridor ${a.id} -> ${b.id} crosses ${room.id}`);
    }
  }
}
for (const [id, count] of degree) if (!count) errors.push(`Orphan node: ${id}`);

function reachable(confirmedOnly: boolean): Set<string> {
  const seen = new Set<string>(["campus:gate"]), queue = ["campus:gate"];
  const links = new Map<string, string[]>();
  for (const e of graph.edges) if (!confirmedOnly || e.confirmed) {
    if (!links.has(e.from)) links.set(e.from, []);
    if (!links.has(e.to)) links.set(e.to, []);
    links.get(e.from)!.push(e.to); links.get(e.to)!.push(e.from);
  }
  for (let i = 0; i < queue.length; i++) for (const next of links.get(queue[i]) ?? [])
    if (!seen.has(next)) { seen.add(next); queue.push(next); }
  return seen;
}
const confirmed = reachable(true), possible = reachable(false);
const unconfirmed = graph.venues.filter(v => !confirmed.has(v.nodeId));
for (const v of unconfirmed) if (!possible.has(v.nodeId)) {
  const floor=floorById.get(v.floor);
  const room=floor && [...floor.rooms,...floor.toilets,...floor.facilities].find(r=>r.id===v.id);
  if (room?.confirmed!==false) errors.push(`Disconnected venue: ${v.id}`);
}

const readData = (name: string) => JSON.parse(readFileSync(`src/venues/data/${name}.json`, "utf8"));
errors.push(...validateGeometry(floors,readData("plan-text")));
errors.push(...validateMapPresentation(floors,graph));
const destinations = graph.venues;
const startList = graph.venues.filter(v => ["room","landmark"].includes(nodes.get(v.nodeId)?.type ?? ""));
if (destinations.length !== graph.venues.length || startList.length !== graph.venues.length) errors.push("Invalid venue lists");
const pointEqual = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];
for (const floor of floors) for (const c of floor.corridors)
  if (pointEqual(c.spine[0], c.spine[1]))
    errors.push(`Invalid corridor spine: ${c.id}`);
console.log(`${floors.length} floors, ${graph.venues.length} venues, ${graph.nodes.length} nodes, ${graph.edges.length} edges`);
console.log(`${confirmed.size} nodes reachable by confirmed links. ${unconfirmed.length} venues require unconfirmed links.`);
if (errors.length) { console.error(errors.join("\n")); process.exitCode = 1; }
else console.log("Venue validation passed.");
