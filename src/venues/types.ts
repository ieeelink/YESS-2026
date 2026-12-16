export type Point = [number, number];
export type Box = [number, number, number, number];
export type PlaceType = "room" | "hall" | "lab" | "facility";
export type FacilityType = "toilet" | "canteen" | "registration" | "water";
export type WashroomKind = "girls" | "boys" | "staff" | "accessible" | "unspecified";
export type FacilityFilter = FacilityType | "girls-washroom" | "boys-washroom" | "any-washroom";
export type EdgeType = "corridor" | "road" | "walkway" | "stair" | "lift" | "passage";

export interface Room {
  id: string;
  label: string;
  type: PlaceType;
  box: Box;
  door: Point;
  corridor: string;
  hallName?: string;
  aliases?: string[];
  facility?: FacilityType;
  note?: string;
  confirmed?: boolean;
  source?: "plan";
  sourceLabel?: string;
  printedLabel?: string;
  planBox?: Box;
  planPoints?: Point[];
  labelPoint?: Point;
  labelAngle?: number;
  washroomKind?: WashroomKind;
  sharedWith?: string;
  accessRoom?: string;
  labelOnly?: boolean;
  walkable?: boolean;
  doorSource?: "plan-opening" | "wall-midpoint";
}
export interface Washroom {
  id: string; block: string; floor: string; planBox: Box; planPoints?: Point[];
  kind: WashroomKind; source: "plan-label" | "organiser"; sourceLabel: string;
  door: Point; corridor: string; nearestRoom?: string; labelPoint?: Point; label?: string;
  doorSource?: "plan-opening" | "wall-midpoint"; confirmed?: boolean;
  accessRoom?: string;
  kindEvidence?: string;
}
export interface Corridor { id: string; label: string; box: Box; spine: [Point, Point]; source?: "plan"; planBox?: Box; planPoints?: Point[]; printedLabel?: string; hidden?: boolean }
export interface Landing { id: string; shaft: string; box: Box; point: Point; corridor?: string; source?: "plan"; planBox?: Box; planPoints?: Point[]; printedLabel?: string; hidden?: boolean }
export interface Entry { id: string; label: string; point: Point; corridor: string; confirmed: boolean; showOnMap?: boolean }
export interface Connection { from: string; to: string; type: "stair" | "lift" | "passage"; confirmed: boolean }
export interface Area { id?: string; label: string; box: Box; kind: "court" | "open" | "room"; source?: "plan"; planBox?: Box; planPoints?: Point[]; labelPoint?: Point; labelAngle?: number }
export interface Floor {
  id: string; block: string; label: string; level: number; viewBox: Box;
  hasPlan?: boolean;
  planSource?: { page: number; cropPixels: Box; dpi: number };
  rooms: Room[]; toilets: Room[]; facilities: Room[];
  corridors: Corridor[]; stairs: Landing[]; lifts: Landing[]; entries: Entry[];
  connections: Connection[]; areas: Area[]; labels: { label: string; point: Point; source?: "plan"; secondary?: boolean; angle?: number }[];
  joins: { a: string; b: string; point: Point; confirmed: boolean }[];
}
export interface Block { id: string; name: string; polygon: Point[]; labelPoint?: Point }
export interface RoadPoint { id: string; point: Point }
export interface Road { id: string; nodes: string[]; confirmed: boolean; kind?: "road" | "walkway" }
export interface CampusEntry { id: string; block: string; point: Point; road: string; floorEntry?: string; confirmed: boolean; evidence?: string }
export interface Landmark { id: string; label: string; point: Point; road: string; confirmed: boolean; aliases?: string[]; labelPoint?: Point; facility?: FacilityType; hideLabel?: boolean }
export interface Campus {
  viewBox: Box; blocks: Block[]; junctions: RoadPoint[]; roads: Road[];
  entries: CampusEntry[]; landmarks: Landmark[]; passages: Connection[];
  wayfinding?: { block: string; label: string; point: Point; angle: number }[];
  features?: { kind: "pond" | "parking" | "ground" | "garden" | "court"; polygon: Point[] }[];
}
export interface Venue {
  id: string; label: string; block: string; floor: string; hallName?: string;
  nodeId: string; type: PlaceType; searchAliases: string[]; facility?: FacilityType; washroomKind?: WashroomKind;
}
export interface Node {
  id: string; label: string; point: Point; block?: string; floor?: string;
  shaft?: string;
  type: "room" | "door" | "junction" | "stair" | "lift" | "entry" | "road" | "landmark";
}
export interface Edge { from: string; to: string; type: EdgeType; confirmed: boolean }
export interface FloorInfo { id: string; block: string; level: number; label: string }
export interface Graph { nodes: Node[]; edges: Edge[]; venues: Venue[]; floors: FloorInfo[]; entrances: { id: string; block: string; floorEntry?: string }[] }
