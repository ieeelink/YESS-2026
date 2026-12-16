import { readFileSync, writeFileSync } from "node:fs";
import { buildGraph } from "../src/venues/graph.ts";
import { findRoute } from "../src/venues/routing/route.ts";
import { campus, floors } from "./load-venue-data.ts";

const graph=buildGraph(floors,campus);
const exclusions=JSON.parse(readFileSync("src/venues/data/label-exclusions.json","utf8")) as Record<string,string>;
const todo=readFileSync("TODO.md","utf8");
const reasons=new Map<string,string>();
for (const line of todo.split(/\r?\n/)) {
  const cells=line.split("|").map(s=>s.trim());
  if (cells.length===5 && cells[1]!=="From") reasons.set(cells[1]+"|"+cells[2],cells[3]);
}
const reason=(id:string,block?:string) => {
  if (block==="F") return "The public access door for F-ground-toilet-4 is unconfirmed.";
  if (block==="G") return "The G Ground exit-access passage join is unconfirmed.";
  if (block==="H") return "The H Basement to Basement-1 stair alignment is unconfirmed.";
  if (block==="K") return "The K Block campus entrance and passage connection are unconfirmed.";
  if (/garden/.test(id)) return "The garden access walkway is unconfirmed.";
  if (/chapel/.test(id)) return "The chapel access walkway is unconfirmed.";
  if (/office/.test(id)) return "The office access walkway is unconfirmed.";
  if (/cafeteria/.test(id)) return "The cafeteria public access point is unconfirmed.";
  return "No confirmed connection to the campus road is available.";
};
const blocks=[...campus.blocks.map(b=>b.id),"Campus"];
const failed=graph.nodes.flatMap(n=>{
  const r=findRoute(graph,n.id,"campus:gate");
  return r.status==="ok" ? [] : ["| `"+n.id+"` | "+r.status+" | "+reason(n.id,n.block)+" |"];
});
const links=graph.edges.filter(e=>!e.confirmed).map(e=>
  "| `"+e.from+"` | `"+e.to+"` | "+e.type+" | "+(reasons.get(e.from+"|"+e.to) ?? "See TODO.md for the source ambiguity.")+" |");
const lines=[
  "# Venue navigation review","",
  "The current revision updates the fixed-step router and stacked floor viewer. It adds no venue assignments.",
  "The C Ground landing is a schematic because no complete plan was supplied. Confirm the C and F exterior stair alignment on site.",
  "Outdoor walkway centerlines are schematic. Confirm the traced OAT approach on site.","",
  "## Files changed in this revision","",
  "- `src/venues/types.ts`, `src/venues/graph.ts`, `src/venues/routing/route.ts`",
  "- `src/venues/app.ts`, `src/venues/map-view.ts`, `src/venues/render-floor.ts`, `src/venues/render-campus.ts`, `src/venues/venues.css`, `venues/index.html`",
  "- `src/venues/data/campus.json`, `src/venues/data/floors/A-first.json`, `A-second.json`, `C-ground.json`, `F-ground.json`, `F-first.json`",
  "- `scripts/generate-venue-maps.ts`, `scripts/validate-venues.ts`, `scripts/check-venue-ui.mjs`, `scripts/report-venue-navigation.ts`, `tests/venue-v2-routing.test.ts`, `TODO.md`",
  "- Generated `public/venue-maps/v2/` assets, `src/venues/venue-index.generated.json`, `docs/venue-v2-screenshots/` debug images and this report were refreshed.","",
  "## Indexed venues by block","",
  "| Block | Venues |","| --- | ---: |",
  ...blocks.map(b=>"| "+b+" | "+graph.venues.filter(v=>v.block===b).length+" |"),"",
  "## Unconfirmed edges","",
  "| From | To | Type | Reason |","| --- | --- | --- | --- |",...links,"",
  "## Nodes without a confirmed route to Main Gate","",
  "This audit includes internal graph nodes as well as selectable locations.","",
  "| Node | Status | Reason |","| --- | --- | --- |",...failed,"",
  "## Excluded printed labels","",
  ...Object.entries(exclusions).map(([label,why])=>"- `"+label+"` — "+why),
  "- Additional ambiguous workbook labels and source notes are recorded in [TODO.md](../TODO.md).","",
  "## Blockers","",
  "Production QR codes require the deployed site URL. See [BLOCKERS.md](../BLOCKERS.md).","",
  "## A and B debug screenshots","",
  ...["A-ground","A-first","A-second","B-basement","B-ground","B-first","B-second"].map(id=>"!["+id+"](venue-v2-screenshots/"+id+".png)"),""
];
writeFileSync("docs/venue-navigation-review.md",lines.join("\n"));
console.log("Wrote docs/venue-navigation-review.md ("+failed.length+" unroutable graph nodes, "+links.length+" unconfirmed edges).");
