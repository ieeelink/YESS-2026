export type Point = [number, number];
export type Rect = [number, number, number, number];
export type PlaceType = "room" | "hall" | "lab" | "facility";
export type FacilityKind = "toilet" | "canteen" | "registration" | "water";

export interface Place {
  id: string;
  label: string;
  type: PlaceType;
  rect: Rect;
  door: Point;
  corridorId: string;
  hallName?: string;
  aliases?: string[];
  facility?: FacilityKind;
  note?: string;
}
export interface Corridor { id: string; label: string; rect: Rect }
export interface Stair { id: string; shaft: string; rect: Rect; landing: Point; corridorId?: string }
export interface Lift extends Stair { label: string }
export interface Access { id: string; label: string; point: Point; corridorId: string }
export interface FloorPlan {
  id: string;
  block: string;
  label: string;
  level: number;
  viewBox: Rect;
  rooms: Place[];
  facilities: Place[];
  corridors: Corridor[];
  stairs: Stair[];
  lifts: Lift[];
  entrances: Access[];
}
export interface CampusBlock { id: string; name: string; polygon: Point[] }
export interface RoadNode { id: string; point: Point }
export interface CampusEntrance { id: string; block: string; floorNodeId?: string; point: Point; roadNodeId: string; confirmed: boolean }
export interface Landmark { id: string; label: string; point: Point; roadNodeId: string; confirmed: boolean }
export interface CampusLink { from: string; to: string; confirmed: boolean; label: string }
export interface CampusRoad { id: string; nodes: string[]; confirmed: boolean }
export interface CampusPlan {
  viewBox: Rect;
  blocks: CampusBlock[];
  roadNodes: RoadNode[];
  roads: CampusRoad[];
  entrances: CampusEntrance[];
  landmarks: Landmark[];
  links: CampusLink[];
}
export interface Venue {
  id: string; label: string; block: string; floor: string; hallName?: string;
  nodeId: string; type: PlaceType; searchAliases: string[];
}
export interface GraphNode { id: string; label: string; block?: string; floor?: string; point: Point; type: "room" | "door" | "junction" | "stair" | "lift" | "entrance" | "road" | "landmark" }
export interface GraphEdge { from: string; to: string; type: "corridor" | "road" | "stair" | "lift" | "passage"; confirmed: boolean }
export interface VenueGraph { nodes: GraphNode[]; edges: GraphEdge[]; venues: Venue[] }
