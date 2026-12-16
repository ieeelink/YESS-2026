import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderFloor } from "../src/venues/render-floor.ts";
import { renderCampus } from "../src/venues/render-campus.ts";
import { campus, floors } from "./load-venue-data.ts";
import { buildGraph } from "../src/venues/graph.ts";

const out = join(process.cwd(), "public/venue-maps/v2");
const debug = join(process.cwd(), "tmp/venue-v2-debug");
mkdirSync(out, { recursive: true });
mkdirSync(debug, { recursive: true });
const graph = buildGraph(floors, campus);
const events=JSON.parse(readFileSync("src/data/events.generated.json","utf8")) as {venues:{venueId:string|null}[]}[];
const eventIds=new Set(events.flatMap(e=>e.venues.flatMap(v=>v.venueId?[v.venueId]:[])));
for (const floor of floors) {
  if (floor.hasPlan !== false) writeFileSync(join(out, `${floor.id}.svg`), renderFloor(floor,graph,false,{eventIds}));
  writeFileSync(join(debug, `${floor.id}.debug.svg`), renderFloor(floor, graph, true));
}
writeFileSync(join(out, "campus.svg"), renderCampus(campus));
writeFileSync(join(debug, "campus.debug.svg"), renderCampus(campus, graph, true));
writeFileSync(join(process.cwd(),"src/venues/venue-index.generated.json"),JSON.stringify(graph.venues,null,2)+"\n");
console.log(`Generated ${floors.filter(f=>f.hasPlan!==false).length} floor maps in ${out}`);
