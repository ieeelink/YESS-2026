import test from "node:test";
import assert from "node:assert/strict";
import { campus, floors } from "../scripts/load-venue-data.ts";
import { buildGraph } from "../src/venues/graph.ts";
import { crossesPolygon, distanceToBoundary } from "../src/venues/geometry.ts";
import { renderCampus } from "../src/venues/render-campus.ts";
import { findRoute } from "../src/venues/routing/route.ts";
import type { Point } from "../src/venues/types.ts";

const graph=buildGraph(floors,campus);
const junctions=new Map(campus.junctions.map(n=>[n.id,n.point]));
function segmentDistance(p:Point,a:Point,b:Point) {
  const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;
  const t=length ? Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length)) : 0;
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
}

test("campus roads follow sampled dotted centerlines in the source plan",()=>{
  // Coordinates measured on the PDF with its width scaled to 1000 units.
  const samples:Point[]=[[398.5,853.2],[380.3,752.1],[439.1,493.8],[540.9,402.5],
    [399.7,311.8],[297.4,444],[247,558.6],[288.5,606.2],[735.4,273.4],[211.2,851]];
  const segments=campus.roads.filter(r=>r.confirmed && r.kind!=="walkway").flatMap(r=>
    r.nodes.slice(1).map((id,i)=>[junctions.get(r.nodes[i])!,junctions.get(id)!] as const));
  for (const p of samples)
    assert.ok(segments.some(([a,b])=>segmentDistance(p,a,b)<4),`Source road sample ${p}`);
});

test("mapped approaches stay on building edges and outdoors stays outside blocks",()=>{
  for (const entry of campus.entries.filter(e=>e.confirmed)) {
    const block=campus.blocks.find(b=>b.id===entry.block)!;
    assert.ok(distanceToBoundary(entry.point,block.polygon)<4,entry.id);
    assert.ok(entry.evidence,entry.id);
  }
  for (const e of graph.edges.filter(e=>e.type==="road" || e.type==="walkway")) {
    const a=graph.nodes.find(n=>n.id===e.from)!,b=graph.nodes.find(n=>n.id===e.to)!;
    for (const block of campus.blocks)
      assert.equal(crossesPolygon(a.point,b.point,block.polygon),false,`${e.from} → ${e.to}: ${block.id}`);
  }
  const svg=renderCampus(campus);
  assert.match(svg,/<path d="M\d+ \d+V\d+/);
  assert.match(svg,/data-road-centerline=""/);
  assert.match(svg,/data-wayfinding="B"/);
  assert.match(svg,/Way to Civil/);
  assert.doesNotMatch(svg,/data-campus-entry="campus:K:entry"/);
  assert.doesNotMatch(svg,/data-campus-entry="campus:F:ground-entry"/);
});

test("campus routes use the mapped roads and the labelled Civil walkway",()=>{
  for (const [from,to] of [["campus:gate","A-101"],["B-104","F-100"],["C-201","G-304"],["H-101","F-100"]]) {
    const result=findRoute(graph,from,to);
    assert.equal(result.status,"ok",`${from} → ${to}`);
    if (result.status==="ok") assert.ok(result.edges.some(e=>e.type==="road" || e.type==="walkway"));
  }
  const civil=findRoute(graph,"H-101","G-304");
  assert.equal(civil.status,"ok");
  if (civil.status==="ok") assert.ok(civil.nodes.some(n=>n.id==="road:civil-approach-junction"));
});

test("campus wayfinding signs do not cover the active route",()=>{
  const route=findRoute(graph,"A-304(a)","B-104");
  assert.equal(route.status,"ok");if (route.status!=="ok") return;
  const campusStep=route.steps.find(s=>s.kind==="campus")!;
  const original=renderCampus(campus), highlighted=renderCampus(campus,graph,false,campusStep.polyline);
  assert.match(original,/transform="translate\(325\.15 385\.05\) rotate\(51\)"/);
  assert.doesNotMatch(highlighted,/transform="translate\(325\.15 385\.05\) rotate\(51\)"/);
  assert.match(highlighted,/transform="translate\(472\.1 267\.3\) rotate\(54\)"/);
});
