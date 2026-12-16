import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { campus, floors } from "../scripts/load-venue-data.ts";
import { validateGeometry } from "../scripts/validate-geometry.ts";
import { buildGraph } from "../src/venues/graph.ts";
import { matchesFacility, nearestFacility } from "../src/venues/facilities.ts";
import { roomHighlightMarkup, renderFloor } from "../src/venues/render-floor.ts";
import { shapePoints } from "../src/venues/geometry.ts";
import type { Room } from "../src/venues/types.ts";

const printed=JSON.parse(readFileSync("src/venues/data/plan-text.json","utf8")) as Record<string,string[]>;
const graph=buildGraph(floors,campus);
const area=(r:Room)=>{
  const ps=shapePoints(r.box,r.planPoints);
  return Math.abs(ps.reduce((sum,p,i)=>sum+p[0]*ps[(i+1)%ps.length][1]-p[1]*ps[(i+1)%ps.length][0],0))/2;
};

test("measured geometry and printed washroom counts validate",()=>{
  assert.deepEqual(validateGeometry(floors,printed),[]);
  const b=floors.find(f=>f.id==="B-ground")!;
  const room=(id:string)=>b.rooms.find(r=>r.id===id)!;
  assert.ok(area(room("B-117"))>=2*area(room("B-115")));
  assert.equal(room("B-111").hallName,"Staff Room");
  assert.ok(b.labels.some(l=>l.label==="Lobby"));
  assert.ok(b.toilets.some(r=>r.id==="B-ground-toilet-1"));
});

test("validation rejects missing source, overlaps, absent labels and out-of-bounds rooms",()=>{
  const f=structuredClone(floors.find(f=>f.id==="B-ground")!);
  f.rooms[0].source=undefined;
  f.rooms[1].sourceLabel="NOT ON THE PLAN";
  f.rooms[2].box=[-1,0,100,100];
  f.rooms[3].box=[...f.rooms[4].box];
  const errors=validateGeometry([f],printed).join("\n");
  for (const phrase of ["missing plan source","label absent","outside viewBox","overlapping"]) assert.ok(errors.includes(phrase),phrase);
});

test("room highlights cover the complete rectangle or polygon",()=>{
  const room=floors.find(f=>f.id==="G-second")!.rooms.find(r=>r.id==="G-314")!;
  const markup=roomHighlightMarkup(room);
  assert.ok(markup.startsWith("<polygon"));
  for (const p of room.planPoints!) assert.ok(markup.includes(p.join(",")));
  assert.ok(markup.includes('fill="#4ade80"') && markup.includes('stroke="#4ade80"'));
  const rect=floors.find(f=>f.id==="B-ground")!.rooms.find(r=>r.id==="B-117")!;
  const [x,y,w,h]=rect.box;
  assert.ok(roomHighlightMarkup(rect).includes(`x="${x}" y="${y}" width="${w}" height="${h}"`));
});

test("washrooms use explicit kinds and nearest matching routes",()=>{
  const none={...graph,venues:graph.venues.map(v=>v.washroomKind?{...v,washroomKind:"unspecified" as const}:v)};
  for (const kind of ["girls-washroom","boys-washroom"] as const) {
    assert.ok(!none.venues.some(v=>matchesFacility(v,kind)));
    assert.equal(nearestFacility(none,"A-107",kind),undefined);
  }
  assert.ok(nearestFacility(graph,"A-107","any-washroom"));
  for (const kind of ["girls-washroom","boys-washroom"] as const) {
    const found=nearestFacility(graph,"B-104",kind);
    if (found) assert.equal(found.washroomKind,kind.split("-")[0]);
  }
  const blank=floors.find(f=>f.id==="C-second")!;
  assert.equal(blank.toilets.length,0);
  assert.ok(!renderFloor(blank).includes('stroke-linecap="round"><circle'));
});
