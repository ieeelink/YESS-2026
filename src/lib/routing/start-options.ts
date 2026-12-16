import type { VenueNode } from "./types";

const order: Record<VenueNode["type"], number> = {
  stair: 0, lift: 0, entrance: 0, exit: 0,
  junction: 1, passage: 1, road: 1,
  room: 2, landmark: 3,
};

export function compareStartOptions(a: VenueNode, b: VenueNode): number {
  return order[a.type] - order[b.type] || a.label.localeCompare(b.label, undefined, { numeric: true });
}

export function indoorStartOptions(nodes: VenueNode[], buildingId: string, floorId: string): VenueNode[] {
  return nodes.filter(node => node.type === "room" && node.buildingId === buildingId && node.floorId === floorId).sort(compareStartOptions);
}
