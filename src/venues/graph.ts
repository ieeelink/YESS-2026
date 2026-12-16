import type { Campus, Corridor, Edge, Floor, Graph, Node, Point, Room, Venue } from "./types.ts";
import { inShape } from "./geometry.ts";
import { repairPlanWalkways } from "./plan-walkways.ts";
import type { WalkwayRepairs } from "./plan-walkways.ts";
import walkwayJson from "./data/plan-walkway-repairs.json" with { type: "json" };

// Read-only plan metadata for presentation. It does not participate in routing.
const presentationPlans=new WeakMap<Graph,Floor[]>();
export const mapPlansFor=(graph:Graph)=>presentationPlans.get(graph);

export function roomCenter(room: Room): Point {
  const [x, y, w, h] = room.box;
  const middle: Point=[x+w/2,y+h/2];
  if (inShape(middle,room.box,room.planPoints)) return middle;
  if (room.labelPoint && inShape(room.labelPoint,room.box,room.planPoints)) return room.labelPoint;
  // Concave rooms can have their bounding-box centre outside the room.
  for (let j=1;j<20;j++) for (let i=1;i<20;i++) {
    const p:Point=[x+w*i/20,y+h*j/20];
    if (inShape(p,room.box,room.planPoints)) return p;
  }
  return middle;
}

export function projectToSpine(point: Point, corridor: Corridor): Point {
  const [a, b] = corridor.spine;
  const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;
  const t=length ? Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/length)) : 0;
  return [Math.round((a[0]+t*dx)*1000)/1000,Math.round((a[1]+t*dy)*1000)/1000];
}

export function buildGraph(floors: Floor[], campus: Campus, generated?:WalkwayRepairs): Graph {
  const nodes = new Map<string, Node>();
  const edges: Edge[] = [];
  const venues: Venue[] = [];
  const addNode = (node: Node) => {
    if (nodes.has(node.id)) throw new Error(`Duplicate node ${node.id}`);
    nodes.set(node.id, node);
  };
  const edge = (from: string, to: string, type: Edge["type"], confirmed = true) => {
    if (from !== to) edges.push({ from, to, type, confirmed });
  };
  for (const floor of floors) {
    const firstEdge=edges.length;
    const corridors = new Map(floor.corridors.map(c => [c.id, c]));
    const points = new Map<string, Map<string, Point>>();
    const junction = (corridorId: string, point: Point) => {
      const corridor = corridors.get(corridorId);
      if (!corridor) throw new Error(`${floor.id}: missing corridor ${corridorId}`);
      const p = projectToSpine(point, corridor);
      const id = `junction:${corridorId}:${p.join(",")}`;
      if (!nodes.has(id)) addNode({ id, label: corridor.label, point: p, type: "junction", block: floor.block, floor: floor.id });
      if (!points.has(corridorId)) points.set(corridorId, new Map());
      points.get(corridorId)!.set(id, p);
      return id;
    };
    for (const room of [...floor.rooms, ...floor.toilets, ...floor.facilities]) {
      const common = { block: floor.block, floor: floor.id };
      addNode({ id: room.id, label: room.label, point: roomCenter(room), type: "room", ...common });
      const door = `door:${room.id}`;
      addNode({ id: door, label: `${room.label} door`, point: room.door, type: "door", ...common });
      edge(room.id, door, "corridor", room.confirmed !== false);
      if (room.accessRoom) edge(door, `door:${room.accessRoom}`, "corridor", room.confirmed !== false);
      else edge(door, junction(room.corridor, room.door), "corridor", room.confirmed !== false);
      venues.push({ id: room.id, label: room.label, block: floor.block, floor: floor.id, nodeId: room.id,
        type: room.type, searchAliases: room.aliases ?? [], ...(room.hallName ? { hallName: room.hallName } : {}),
        ...(room.facility ? { facility: room.facility } : {}),
        ...(room.washroomKind ? { washroomKind: room.washroomKind } : {}) });
    }
    for (const [type, landings] of [["stair", floor.stairs], ["lift", floor.lifts]] as const) {
      for (const landing of landings) {
        addNode({ id: landing.id, label: `${floor.block} Block · ${floor.label} ${type} landing`, point: landing.point,
          type, shaft: landing.shaft, block: floor.block, floor: floor.id });
        if (landing.corridor) edge(landing.id, junction(landing.corridor, landing.point), "corridor");
      }
    }
    for (const entry of floor.entries) {
      addNode({ id: entry.id, label: entry.label, point: entry.point, type: "entry", block: floor.block, floor: floor.id });
      edge(entry.id, junction(entry.corridor, entry.point), "corridor", entry.confirmed);
    }
    for (const join of floor.joins) {
      const a = junction(join.a, join.point), b = junction(join.b, join.point);
      edge(a, b, "corridor", join.confirmed);
    }
    for (const [id, group] of points) {
      const corridor = corridors.get(id)!;
      const [s,t]=corridor.spine, dx=t[0]-s[0],dy=t[1]-s[1];
      const ordered = [...group].sort((a,b)=>(a[1][0]-b[1][0])*dx+(a[1][1]-b[1][1])*dy);
      for (let i = 1; i < ordered.length; i++) edge(ordered[i - 1][0], ordered[i][0], "corridor");
    }
    for (const connection of floor.connections) edges.push(connection);
    repairPlanWalkways(floor,nodes,edges,firstEdge,walkwayJson as unknown as WalkwayRepairs,generated);
  }
  for (const point of campus.junctions) addNode({ id: `road:${point.id}`, label: `Campus road · ${point.id}`, point: point.point, type: "road" });
  for (const road of campus.roads) {
    for (let i = 1; i < road.nodes.length; i++) edge(`road:${road.nodes[i - 1]}`, `road:${road.nodes[i]}`, road.kind === "walkway" ? "walkway" : "road", road.confirmed);
  }
  for (const entry of campus.entries) {
    addNode({ id: entry.id, label: `${entry.block} Block entrance`, point: entry.point, type: "entry", block: entry.block });
    edge(entry.id, `road:${entry.road}`, "walkway", entry.confirmed);
    if (entry.floorEntry) edge(entry.id, entry.floorEntry, "passage", entry.confirmed);
  }
  for (const landmark of campus.landmarks) {
    addNode({ id: landmark.id, label: landmark.label, point: landmark.point, type: "landmark" });
    edge(landmark.id, `road:${landmark.road}`, "walkway", landmark.confirmed);
    if (landmark.facility) venues.push({ id: landmark.id, label: landmark.label, block: "Campus",
      floor: "campus", nodeId: landmark.id, type: "facility", searchAliases: landmark.aliases ?? [],
      facility: landmark.facility });
  }
  edges.push(...campus.passages);
  const graph:Graph={ nodes: [...nodes.values()], edges, venues,
    floors: floors.map(({id,block,level,label})=>({id,block,level,label})),
    entrances: campus.entries.map(({id,block,floorEntry})=>({id,block,floorEntry})) };
  presentationPlans.set(graph,floors);
  return graph;
}
