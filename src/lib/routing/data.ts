import buildings from "../../data/venues/buildings.json";
import floors from "../../data/venues/floors.json";
import nodes from "../../data/venues/nodes.json";
import edges from "../../data/venues/edges.json";
import venues from "../../data/venues/venues.json";
import qrPoints from "../../data/venues/qr-points.json";
import quickPicks from "../../data/venues/quick-picks.json";

export interface Building { id: string; name: string; shortCode: string; campusPosition: { x: number; y: number } | null; entryNodeIds: string[]; exitNodeIds: string[] }
export interface Floor { id: string; buildingId: string; label: string; order: number | null; svgFile: string | null }
export interface Venue { venueId: string; displayName: string; nodeId: string; buildingId: string; floorId: string; aliases: string[] }
export interface QrPoint { qrId: string; nodeId: string; label: string }
export interface QuickPick { id: string; label: string }
export const venueData = { buildings: buildings as Building[], floors: floors as Floor[], nodes: nodes as import("./types").VenueNode[], edges: edges as import("./types").VenueEdge[], venues: venues as Venue[], qrPoints: qrPoints as QrPoint[], quickPicks: quickPicks as QuickPick[] };
