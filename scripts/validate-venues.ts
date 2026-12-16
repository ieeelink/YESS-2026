import { campus, floors } from "./load-venue-data.ts";
import { buildVenueGraph } from "../src/venues/graph.ts";
import { crossesPolygon, crossesRect, inRect, onRect } from "../src/venues/geometry.ts";
import type { Point } from "../src/venues/types.ts";

const errors: string[] = [];
const fail = (message: string) => errors.push(message);
const unique = (values: string[], context: string) => {
  const seen = new Set<string>();
  for (const value of values) { if (seen.has(value)) fail(`Duplicate ${context} ${value}`); seen.add(value); }
};
unique(floors.map(f => f.id), "floor");
unique(campus.blocks.map(b => b.id), "block");
unique(campus.roadNodes.map(n => n.id), "road node");
for (const floor of floors) {
  const places = [...floor.rooms, ...floor.facilities];
  unique([...places, ...floor.corridors, ...floor.stairs, ...floor.lifts, ...floor.entrances].map(p => p.id), `element on ${floor.id}`);
  for (const place of places) {
    const corridor = floor.corridors.find(c => c.id === place.corridorId);
    if (!corridor || !onRect(place.door, place.rect) || !onRect(place.door, corridor.rect)) fail(`Invalid door for ${place.id}`);
    if (!inRect([place.rect[0], place.rect[1]], floor.viewBox) || !inRect([place.rect[0] + place.rect[2], place.rect[1] + place.rect[3]], floor.viewBox)) fail(`Place outside floor: ${place.id}`);
  }
  for (const connector of [...floor.stairs, ...floor.lifts]) {
    if (!inRect(connector.landing, connector.rect)) fail(`Landing outside ${connector.id}`);
    if (connector.corridorId && !floor.corridors.some(c => c.id === connector.corridorId && inRect(connector.landing, c.rect))) fail(`Landing outside corridor: ${connector.id}`);
  }
  for (const entry of floor.entrances) if (!floor.corridors.some(c => c.id === entry.corridorId && inRect(entry.point, c.rect))) fail(`Entrance outside corridor: ${entry.id}`);
  if (floor.block !== "B" && floor.lifts.length) fail(`Unexpected lift on ${floor.id}`);
}

// Printed labels transcribed from the A and B reference sheets. Ambiguous
// labels without an identifiable room boundary are recorded in TODO.md.
const printed: Record<string, string[]> = {
  "A-ground": "A-101 A-102 A-103 A-104 A-104 A-105 A-106 A-107 A-108 A-109 A-110 A-101A A-105A1 A-105A2 A-106A".split(" "),
  "A-second": "A-301 A-302 A-303 A-304(a) A-304(b) A-305 A-306 A0307 A-308 A-309 A-310".split(" "),
  "B-basement": "A-002 A-003 A-004 A-005".split(" "),
  "B-ground": "B-100 B-101 B-102 B-103 B-104 B-105(a) B-105(b) B-106 B-107 B-108 B-109 B-110 B-110-A B-111 B-112 B-113 B-114 B-114(a) B-115 B-116 B-117".split(" "),
  "B-first": "B-200 B-200(a) B-201 B-202 B-203 B-204 B-205 B-205(a) B-206 B-207 B-208 B-209 B-210 B-211 B-212 B-213 B-214 B-214(a) B-215 B-215(a) B-216 B-217".split(" "),
  "B-second": "B-300 B-300(a) B-301 B-302 B-303 B-304(a) B-305 B-305(a) B-306 B-307 B-308 B-309 B-310 B-310(a) B-311 B-311(a) B-311(b) B-312 B-313 B-314 B-315 B-315 B-316 B-317".split(" "),
};
for (const [id, labels] of Object.entries(printed)) {
  const floor = floors.find(f => f.id === id);
  if (!floor) { fail(`Missing floor ${id}`); continue; }
  const available = [...floor.rooms, ...floor.facilities].map(p => p.label);
  for (const label of labels) {
    const index = available.indexOf(label);
    if (index < 0) fail(`Missing printed label ${id} ${label}`);
    else available.splice(index, 1);
  }
}

const roads = new Map(campus.roadNodes.map(n => [n.id, n.point]));
const outdoor: { name: string; a?: Point; b?: Point }[] = [];
for (const road of campus.roads) for (let i = 1; i < road.nodes.length; i++) outdoor.push({ name: `${road.nodes[i - 1]} to ${road.nodes[i]}`, a: roads.get(road.nodes[i - 1]), b: roads.get(road.nodes[i]) });
for (const item of [...campus.entrances, ...campus.landmarks]) outdoor.push({ name: item.id, a: item.point, b: roads.get(item.roadNodeId) });
for (const segment of outdoor) {
  if (!segment.a || !segment.b) { fail(`Missing road endpoint: ${segment.name}`); continue; }
  for (const block of campus.blocks) if (crossesPolygon(segment.a, segment.b, block.polygon)) fail(`Outdoor segment ${segment.name} crosses ${block.id} Block`);
}
try {
  const graph = buildVenueGraph(campus, floors);
  const byId = new Map(graph.nodes.map(n => [n.id, n]));
  for (const edge of graph.edges) {
    const a = byId.get(edge.from), b = byId.get(edge.to);
    if (!a || !b) { fail(`Missing edge endpoint ${edge.from} to ${edge.to}`); continue; }
    if (edge.type !== "corridor" || !a.floor || a.floor !== b.floor) continue;
    const floor = floors.find(f => f.id === a.floor)!;
    for (const place of [...floor.rooms, ...floor.facilities]) {
      if (a.id === place.id || b.id === place.id || a.id === `door:${place.id}` || b.id === `door:${place.id}`) continue;
      if (crossesRect(a.point, b.point, place.rect)) fail(`Corridor ${a.id} to ${b.id} crosses ${place.id}`);
    }
  }
  const adjacent = new Map(graph.nodes.map(n => [n.id, [] as string[]]));
  for (const e of graph.edges) { adjacent.get(e.from)?.push(e.to); adjacent.get(e.to)?.push(e.from); }
  for (const [id, links] of adjacent) if (!links.length) fail(`Orphan node ${id}`);
  const reached = new Set<string>(["campus-main-gate"]), queue = [...reached];
  while (queue.length) for (const next of adjacent.get(queue.pop()!) ?? []) if (!reached.has(next)) { reached.add(next); queue.push(next); }
  const unconfirmed = graph.edges.filter(e => !e.confirmed);
  for (const venue of graph.venues) if (!reached.has(venue.nodeId) && !unconfirmed.some(e => e.from === venue.nodeId || e.to === venue.nodeId)) fail(`Unreachable venue ${venue.id}`);
  console.log(`Validated ${floors.length} floors, ${graph.venues.length} venues, ${graph.nodes.length} nodes and ${graph.edges.length} edges.`);
} catch (error) { fail(error instanceof Error ? error.message : String(error)); }
if (errors.length) { console.error(errors.join("\n")); process.exitCode = 1; }
