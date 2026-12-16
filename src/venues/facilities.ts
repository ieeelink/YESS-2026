import type { FacilityFilter, Graph, Venue } from "./types.ts";
import { nearestConfirmedNode } from "./routing/route.ts";

export function matchesFacility(v: Venue, type: FacilityFilter): boolean {
  if (type==="girls-washroom") return v.facility==="toilet" && v.washroomKind==="girls";
  if (type==="boys-washroom") return v.facility==="toilet" && v.washroomKind==="boys";
  if (type==="any-washroom") return v.facility==="toilet";
  return v.facility===type;
}
export function nearestFacility(graph: Graph, from: string, type: FacilityFilter, stepFree = false): Venue | undefined {
  const candidates=graph.venues.filter(v=>matchesFacility(v,type));
  const nearest=nearestConfirmedNode(graph,from,new Set(candidates.map(v=>v.nodeId)),stepFree);
  return candidates.find(v=>v.nodeId===nearest);
}
