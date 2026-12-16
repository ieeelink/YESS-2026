import { writeFileSync } from "node:fs";
import { buildGraph } from "../src/venues/graph.ts";
import type { WalkwayRepairs } from "../src/venues/plan-walkways.ts";
import { campus, floors } from "./load-venue-data.ts";

const repairs:WalkwayRepairs={};
buildGraph(floors,campus,repairs);
writeFileSync("src/venues/data/plan-walkway-repairs.json",JSON.stringify(repairs,null,2)+"\n");
console.log(`Generated ${Object.keys(repairs).length} measured walkway checks.`);
