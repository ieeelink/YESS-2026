import type { EdgeType, RouteLeg, RouteResult, VenueEdge, VenueNode } from "./types";

const WALKABLE: EdgeType[] = ["corridor", "verandah", "passage", "road"];
const transitionKind = (edge: VenueEdge, from: VenueNode, to: VenueNode): RouteLeg["kind"] => edge.type === "stair" || edge.type === "lift" ? "connector" : edge.type === "road" || edge.type === "passage" && edge.approximate && from.floorId === null && to.floorId === null ? "outdoor" : "indoor";

function cost(edge: VenueEdge, from: VenueNode, to: VenueNode, needLift: boolean): number {
  if (edge.type === "stair") return needLift ? Infinity : 8;
  if (edge.type === "lift") return needLift ? 30 : Infinity;
  if (WALKABLE.includes(edge.type)) {
    const measured = Math.hypot(to.x - from.x, to.y - from.y);
    return measured > 0 ? measured : 1;
  }
  return Infinity;
}

function makeLegs(ids: string[], edgesByPair: Map<string, VenueEdge>, nodes: Map<string, VenueNode>): RouteLeg[] {
  const legs: RouteLeg[] = [];
  for (let i = 1; i < ids.length; i++) {
    const from = nodes.get(ids[i - 1])!;
    const to = nodes.get(ids[i])!;
    const edge = edgesByPair.get(`${from.id}>${to.id}`)!;
    const kind = transitionKind(edge, from, to);
    const previous = legs[legs.length - 1];
    const same = previous && previous.kind === kind && (kind === "outdoor" || previous.buildingId === to.buildingId && previous.floorId === to.floorId && previous.connector === (kind === "connector" ? edge.type : undefined));
    if (same) { previous.nodeIds.push(to.id); previous.approximate ||= edge.approximate; if (previous.approximate && kind === "outdoor") previous.instruction = "Follow the approximate campus road or passage to the next building; confirm this connection on site."; continue; }
    const connector = kind === "connector" ? edge.type === "lift" ? "lift" : "stairs" : undefined;
    const instruction = connector ? `Use the ${connector} to continue.` : kind === "outdoor" ? edge.approximate ? "Follow the approximate campus road or passage; confirm this connection on site." : "Follow the highlighted campus road or passage." : "Follow the highlighted indoor path.";
    legs.push({ kind, buildingId: to.buildingId, floorId: to.floorId, ...(connector ? { connector } : {}), nodeIds: [from.id, to.id], instruction, ...(edge.approximate ? { approximate: true } : {}) });
  }
  for (const leg of legs.filter(item => item.kind === "outdoor")) {
    const landmarks = leg.nodeIds.map(id => nodes.get(id)).filter((node): node is VenueNode => Boolean(node && node.type === "landmark")).map(node => node.label);
    const via = landmarks.length ? ` via ${landmarks.join(", ")}` : "";
    leg.instruction = leg.approximate ? `Follow the approximate campus road or passage${via}; verify this connection on site.` : `Follow the highlighted campus road or passage${via}.`;
  }
  return legs;
}

export function findRoute(startId: string, destinationId: string, nodesData: VenueNode[], edges: VenueEdge[], needLift = false, buildings: { id: string; shortCode: string; exitNodeIds: string[] }[] = [], allowFallback = true): RouteResult {
  const nodes = new Map(nodesData.map(node => [node.id, node]));
  if (!nodes.has(startId) || !nodes.has(destinationId)) return { ok: false, reason: "unknown-node", message: "Choose a mapped starting point and destination." };
  if (startId === destinationId) return { ok: true, nodeIds: [startId], legs: [], steps: 0 };

  const distances = new Map<string, number>([[startId, 0]]);
  const previous = new Map<string, string>();
  const previousEdge = new Map<string, VenueEdge>();
  const pending = new Set(nodes.keys());
  while (pending.size) {
    let current: string | undefined;
    let best = Infinity;
    for (const id of pending) { const distance = distances.get(id) ?? Infinity; if (distance < best) { current = id; best = distance; } }
    if (!current || best === Infinity) break;
    pending.delete(current);
    if (current === destinationId) break;
    const from = nodes.get(current)!;
    for (const edge of edges) {
      if (edge.blocked) continue;
      const nextId = edge.from === current ? edge.to : edge.bidirectional && edge.to === current ? edge.from : undefined;
      if (!nextId || !pending.has(nextId)) continue;
      const to = nodes.get(nextId);
      if (!to) continue;
      const weight = cost(edge, from, to, needLift);
      const candidate = best + weight;
      if (candidate < (distances.get(nextId) ?? Infinity)) { distances.set(nextId, candidate); previous.set(nextId, current); previousEdge.set(nextId, edge.from === current ? edge : { ...edge, from: nextId, to: current }); }
    }
  }
  if (!distances.has(destinationId)) {
    const stairsOnlyPathExists = needLift && findRoute(startId, destinationId, nodesData, edges, false, buildings, false).ok;
    if (stairsOnlyPathExists) return { ok: false, reason: "step-free-unavailable", message: "No confirmed step-free route connects these points." };
    const start = nodes.get(startId)!;
    const building = buildings.find(item => item.id === start.buildingId);
    if (allowFallback && building?.exitNodeIds.length) {
      const exitRoutes = building.exitNodeIds
        .map(exitId => ({ exitId, route: findRoute(exitId, destinationId, nodesData, edges, needLift, buildings, false) }))
        .filter((item): item is { exitId: string; route: Extract<RouteResult, { ok: true }> } => item.route.ok)
        .sort((a, b) => a.route.steps - b.route.steps);
      const best = exitRoutes[0];
      if (best) {
        const exit = nodes.get(best.exitId)!;
        const blockName = building.shortCode || building.id;
        const fallbackLeg: RouteLeg = {
          kind: "indoor", buildingId: building.id, floorId: exit.floorId,
          nodeIds: [exit.id],
          instruction: `Exit ${blockName} via the nearest ground-floor exit. This indoor leg is not mapped yet.`,
        };
        return {
          ok: true,
          nodeIds: [start.id, ...best.route.nodeIds],
          legs: [fallbackLeg, ...best.route.legs],
          steps: best.route.steps + 1,
          fallback: true,
          notice: `We don't have a confirmed connection from ${start.label} yet. Follow the fallback from the ${blockName} building exit.`,
        };
      }
    }
    return { ok: false, reason: "no-path", message: "No confirmed route connects these points yet." };
  }
  const route = [destinationId];
  for (let id = destinationId; id !== startId;) { const parent = previous.get(id); if (!parent) return { ok: false, reason: "no-path", message: "No confirmed route connects these points yet." }; route.push(parent); id = parent; }
  route.reverse();
  const directed = new Map<string, VenueEdge>();
  for (let i = 1; i < route.length; i++) directed.set(`${route[i - 1]}>${route[i]}`, previousEdge.get(route[i])!);
  const legs = makeLegs(route, directed, nodes);
  return { ok: true, nodeIds: route, legs, steps: Math.max(0, route.length - 1) };
}
