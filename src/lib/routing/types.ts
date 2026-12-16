export type NodeType = "room" | "junction" | "stair" | "lift" | "entrance" | "exit" | "road" | "passage" | "landmark";
export type EdgeType = "corridor" | "verandah" | "stair" | "lift" | "passage" | "road";
export interface VenueNode { id: string; type: NodeType; buildingId: string | null; floorId: string | null; x: number; y: number; campusX?: number; campusY?: number; label: string; aliases: string[]; approximate?: boolean }
export interface VenueEdge { from: string; to: string; type: EdgeType; bidirectional: boolean; blocked?: boolean; approximate?: boolean }
export interface RouteLeg { kind: "indoor" | "connector" | "outdoor"; buildingId: string | null; floorId: string | null; connector?: "stairs" | "lift"; nodeIds: string[]; instruction: string; approximate?: boolean }
export type RouteResult = { ok: true; nodeIds: string[]; legs: RouteLeg[]; steps: number; fallback?: boolean; notice?: string } | { ok: false; reason: "unknown-node" | "no-path" | "step-free-unavailable"; message: string };
