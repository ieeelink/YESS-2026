import campusJson from "./data/campus.json";
import washroomsJson from "./data/washrooms.json";
import type { Campus, Floor, Washroom } from "./types.ts";
import { buildGraph } from "./graph.ts";
import { withWashrooms } from "./washrooms.ts";

const floorFiles = import.meta.glob<Floor>("./data/floors/*.json", { eager: true, import: "default" });
export const floors = withWashrooms(Object.values(floorFiles),washroomsJson as Washroom[])
  .sort((a,b) => a.block.localeCompare(b.block) || a.level-b.level);
export const campus = campusJson as unknown as Campus;
export const graph = buildGraph(floors, campus);
