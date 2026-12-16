import type { CampusPlan, FloorPlan, GraphEdge, GraphNode, Point, Rect, Venue, VenueGraph } from "./types.ts";

const centre = ([x, y, w, h]: Rect): Point => [x + w / 2, y + h / 2];
const horizontal = (r: Rect) => r[2] >= r[3];
const project = (r: Rect, p: Point): Point => horizontal(r)
  ? [Math.max(r[0], Math.min(r[0] + r[2], p[0])), r[1] + r[3] / 2]
  : [r[0] + r[2] / 2, Math.max(r[1], Math.min(r[1] + r[3], p[1]))];

function contact(a: Rect, b: Rect): Point | null {
  const x = Math.max(a[0], b[0]), y = Math.max(a[1], b[1]);
  const right = Math.min(a[0] + a[2], b[0] + b[2]);
  const bottom = Math.min(a[1] + a[3], b[1] + b[3]);
  return right >= x && bottom >= y ? [(x + right) / 2, (y + bottom) / 2] : null;
}

export function buildVenueGraph(campus: CampusPlan, floors: FloorPlan[]): VenueGraph {
  const nodes = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  const venues: Venue[] = [];
  const add = (node: GraphNode) => {
    if (nodes.has(node.id)) throw new Error(`Duplicate graph node ${node.id}`);
    nodes.set(node.id, node);
    return node.id;
  };
  const link = (from: string, to: string, type: GraphEdge["type"], confirmed = true) => {
    if (from === to || edges.some(e => e.type === type && (e.from === from && e.to === to || e.from === to && e.to === from))) return;
    edges.push({ from, to, type, confirmed });
  };
  const shafts = new Map<string, { level: number; id: string; type: "stair" | "lift" }[]>();
  for (const floor of floors) {
    const context = { block: floor.block, floor: floor.id };
    const corridors = new Map(floor.corridors.map(c => [c.id, c]));
    const spines = new Map<string, Map<string, { id: string; point: Point }>>();
    const spinePoint = (id: string, p: Point) => {
      const corridor = corridors.get(id);
      if (!corridor) throw new Error(`Unknown corridor ${id} on ${floor.id}`);
      const point = project(corridor.rect, p);
      const key = `${point[0]},${point[1]}`;
      const points = spines.get(id) ?? new Map<string, { id: string; point: Point }>();
      spines.set(id, points);
      const existing = points.get(key);
      if (existing) return existing.id;
      const nodeId = `junction:${id}:${key}`;
      add({ id: nodeId, label: corridor.label, ...context, point, type: "junction" });
      points.set(key, { id: nodeId, point });
      return nodeId;
    };
    for (const place of [...floor.rooms, ...floor.facilities]) {
      add({ id: place.id, label: place.label, ...context, point: centre(place.rect), type: "room" });
      const door = add({ id: `door:${place.id}`, label: `${place.label} door`, ...context, point: place.door, type: "door" });
      link(place.id, door, "corridor");
      link(door, spinePoint(place.corridorId, place.door), "corridor");
      venues.push({ id: place.id, label: place.label, block: floor.block, floor: floor.id,
        nodeId: place.id, type: place.type, ...(place.hallName ? { hallName: place.hallName } : {}),
        searchAliases: place.aliases ?? [] });
    }
    for (const [type, connectors] of [["stair", floor.stairs], ["lift", floor.lifts]] as const) {
      for (const connector of connectors) {
        add({ id: connector.id, label: type === "lift" ? "Lift" : "Stairs", ...context, point: connector.landing, type });
        if (connector.corridorId) link(connector.id, spinePoint(connector.corridorId, connector.landing), "corridor");
        const key = `${floor.block}:${connector.shaft}`;
        const list = shafts.get(key) ?? [];
        list.push({ level: floor.level, id: connector.id, type });
        shafts.set(key, list);
      }
    }
    for (const entry of floor.entrances) {
      add({ id: entry.id, label: entry.label, ...context, point: entry.point, type: "entrance" });
      link(entry.id, spinePoint(entry.corridorId, entry.point), "corridor");
    }
    for (let i = 0; i < floor.corridors.length; i++) for (let j = i + 1; j < floor.corridors.length; j++) {
      const a = floor.corridors[i], b = floor.corridors[j], point = contact(a.rect, b.rect);
      if (!point) continue;
      const left = spinePoint(a.id, point), right = spinePoint(b.id, point);
      const aPoint = nodes.get(left)!.point, bPoint = nodes.get(right)!.point;
      if (aPoint[0] === bPoint[0] && aPoint[1] === bPoint[1]) link(left, right, "corridor");
      else {
        const id = add({ id: `intersection:${a.id}:${b.id}`, label: "Passage", ...context, point, type: "junction" });
        link(left, id, "corridor"); link(id, right, "corridor");
      }
    }
    for (const points of spines.values()) {
      const sorted = [...points.values()].sort((a, b) => a.point[0] - b.point[0] || a.point[1] - b.point[1]);
      for (let i = 1; i < sorted.length; i++) link(sorted[i - 1].id, sorted[i].id, "corridor");
    }
  }
  for (const points of shafts.values()) {
    points.sort((a, b) => a.level - b.level);
    for (let i = 1; i < points.length; i++) if (points[i].level === points[i - 1].level + 1 && points[i].type === points[i - 1].type)
      link(points[i - 1].id, points[i].id, points[i].type);
  }
  for (const road of campus.roadNodes) add({ id: `road:${road.id}`, label: "Campus road", point: road.point, type: "road" });
  for (const road of campus.roads) for (let i = 1; i < road.nodes.length; i++) link(`road:${road.nodes[i - 1]}`, `road:${road.nodes[i]}`, "road", road.confirmed);
  for (const entry of campus.entrances) {
    add({ id: entry.id, label: `${entry.block} Block entrance`, block: entry.block, point: entry.point, type: "entrance" });
    link(entry.id, `road:${entry.roadNodeId}`, "road", entry.confirmed);
    if (entry.floorNodeId) link(entry.id, entry.floorNodeId, "passage", entry.confirmed);
  }
  for (const landmark of campus.landmarks) {
    add({ id: landmark.id, label: landmark.label, point: landmark.point, type: "landmark" });
    link(landmark.id, `road:${landmark.roadNodeId}`, "road", landmark.confirmed);
  }
  for (const passage of campus.links) link(passage.from, passage.to, "passage", passage.confirmed);
  return { nodes: [...nodes.values()], edges, venues };
}
