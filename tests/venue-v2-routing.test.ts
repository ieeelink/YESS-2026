import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildGraph } from "../src/venues/graph.ts";
import { findRoute, sideOfTravel, turnDirection } from "../src/venues/routing/route.ts";
import { searchVenues } from "../src/venues/search.ts";
import { crossesPolygon } from "../src/venues/geometry.ts";
import { campus, floors } from "../scripts/load-venue-data.ts";
import { nearestFacility } from "../src/venues/facilities.ts";
import type { Graph, Node } from "../src/venues/types.ts";

const graph=buildGraph(floors,campus);
function route(from: string,to: string,stepFree=false) {
  const r=findRoute(graph,from,to,stepFree);
  assert.equal(r.status,"ok",from+" → "+to);
  if (r.status!=="ok") throw new Error("Route unavailable");
  assert.equal(r.totalSteps,r.steps.length);
  for (let i=0;i<r.steps.length;i++) {
    const s=r.steps[i];
    assert.equal(s.index,i+1);
    assert.ok(s.polyline.length);
    assert.ok(s.directions.length);
    if (i) assert.equal(r.steps[i-1].endMarker.id,s.startMarker.id,"continuous markers");
  }
  assert.ok(r.edges.every(e=>e.confirmed));
  return r;
}
test("room and hall aliases remain searchable",()=>{
  for (const v of graph.venues.filter(v=>v.block==="A"))
    assert.ok(searchVenues(graph.venues,campus,v.label).some(x=>x.id===v.id),v.id);
  for (const [query,id] of [["a304a","A-304(a)"],["A 304 (a)","A-304(a)"],["shannon","B-104"],["olympia","F-100"]])
    assert.ok(searchVenues(graph.venues,campus,query).some(v=>v.id===id),query);
});
test("same floor and same block use fixed steps and continuous shafts",()=>{
  const same=route("A-109","A-107");
  assert.equal(same.category,"same-floor");assert.equal(same.totalSteps,1);
  const a=route("A-109","A-304(a)");
  assert.equal(a.category,"same-block");assert.equal(a.totalSteps,2);
  assert.deepEqual(a.steps.map(s=>s.mapRef),[{block:"A",floor:0},{block:"A",floor:2}]);
  assert.equal(a.steps[0].floorChange?.direction,"up");
  assert.equal(a.steps[0].floorChange?.viaStairId,a.steps[1].startMarker.id);
  const b=route("B-104","B-304(a)");
  assert.equal(b.totalSteps,2);assert.ok(b.edges.some(e=>e.type==="stair"));
  const lift=route("B-104","B-304(a)",true);
  assert.equal(lift.totalSteps,2);assert.equal(lift.steps[0].floorChange?.mode,"lift");
  assert.ok(lift.edges.some(e=>e.type==="lift"));assert.ok(lift.edges.every(e=>e.type!=="stair"));
  assert.equal(findRoute(graph,"A-109","A-304(a)",true).status,"unconfirmed");
});
test("campus and cross-block routes use roads with fixed steps",()=>{
  for (const [from,to] of [["campus:gate","A-304(a)"],["A-304(a)","B-104"],["B-104","A-304(a)"],
    ["C-201","F-100"],["G-304","B-303"],["H-101","F-100"]]) {
    const r=route(from,to);
    assert.equal(r.category,"different-block");assert.equal(r.totalSteps,3);
    assert.equal(r.steps[0].mapRef,"campus");
    assert.ok(r.edges.some(e=>e.type==="road"));
    for (const e of r.edges.filter(e=>e.type==="passage")) {
      const a=graph.nodes.find(n=>n.id===e.from)!, b=graph.nodes.find(n=>n.id===e.to)!;
      assert.ok(!a.floor || !b.floor,"no inter-block passage");
    }
    for (const e of r.edges.filter(e=>e.type==="road")) {
      const a=graph.nodes.find(n=>n.id===e.from)!, b=graph.nodes.find(n=>n.id===e.to)!;
      for (const block of campus.blocks) assert.equal(crossesPolygon(a.point,b.point,block.polygon),false,block.id);
    }
  }
  const gate=route("campus:gate","A-304(a)");
  assert.deepEqual(gate.steps[1].mapRef,{block:"A",floor:0});
  assert.deepEqual(gate.steps[2].mapRef,{block:"A",floor:2});
  const reverse=route("A-304(a)","B-104");
  assert.equal(reverse.steps[0].inside?.floorChange?.direction,"down");
  assert.ok(reverse.steps[1].directions.includes("Your hall is on the Ground floor. No stairs needed."));
  const outdoor=route("campus:gate","campus:oat");
  assert.equal(outdoor.category,"campus");assert.equal(outdoor.totalSteps,1);
  assert.equal(outdoor.steps[0].kind,"campus");
  for (const [from,to] of [["F-201","campus:gate"],["campus:gate","F-201"]]) {
    const r=route(from,to);
    assert.equal(r.totalSteps,3);
    assert.ok(r.edges.filter(e=>e.type==="stair").length>=2,"uses the drawn intermediate-floor transfer");
  }
});
test("unconfirmed and disconnected routes do not return steps",()=>{
  const altered={...graph,edges:graph.edges.map(e=>e.from==="A-101" || e.to==="A-101" ? {...e,confirmed:false} : e)};
  assert.deepEqual(findRoute(altered,"campus:gate","A-101"),{status:"unconfirmed"});
  const disconnected={...altered,edges:altered.edges.filter(e=>e.from!=="A-101" && e.to!=="A-101")};
  assert.deepEqual(findRoute(disconnected,"campus:gate","A-101"),{status:"unreachable"});
  const wrongShaft={...graph,edges:graph.edges.map(e=>e.type==="stair" && e.from.startsWith("A-ground") ?
    {...e,to:e.from.endsWith("west") ? "A-first:stair:east" : "A-first:stair:west"} : e)};
  assert.notEqual(findRoute(wrongShaft,"A-109","A-304(a)").status,"ok");
});
test("inter-block passages are used only when no confirmed road route exists",()=>{
  const roadless={...graph,edges:graph.edges.filter(e=>e.type!=="road" && e.type!=="walkway")};
  const passage=findRoute(roadless,"A-304(a)","B-303");
  assert.equal(passage.status,"ok");
  if (passage.status==="ok") {
    assert.equal(passage.totalSteps,3);
    assert.ok(passage.edges.some(e=>e.type==="passage" && e.from==="A-second:stair:west"));
    for (let i=1;i<passage.steps.length;i++) assert.equal(passage.steps[i-1].endMarker.id,passage.steps[i].startMarker.id);
  }
  const unconfirmed={...roadless,edges:roadless.edges.map(e=>e.type==="passage" ? {...e,confirmed:false} : e)};
  assert.equal(findRoute(unconfirmed,"A-304(a)","B-303").status,"unconfirmed");
});
test("SVG travel geometry determines turns and room sides",()=>{
  assert.equal(turnDirection([0,0],[10,0],[10,10]),"right");
  assert.equal(turnDirection([0,0],[10,0],[10,-10]),"left");
  assert.equal(turnDirection([0,0],[10,0],[20,0]),"straight");
  assert.equal(sideOfTravel([0,0],[10,0],[5,-5]),"left");
  assert.equal(sideOfTravel([10,0],[0,0],[5,-5]),"right");
  const node=(id:string,point:[number,number],type:Node["type"]):Node=>({id,label:id,point,type,block:"A",floor:"A-ground"});
  const nodes=[node("Start",[0,-20],"room"),node("door:Start",[0,0],"door"),node("j0",[0,0],"junction"),
    node("j1",[50,0],"junction"),node("Middle",[50,-20],"room"),node("door:Middle",[50,0],"door"),
    node("j2",[100,0],"junction"),node("door:End",[100,0],"door"),node("End",[100,-20],"room")];
  nodes.filter(n=>n.type==="junction").forEach(n=>n.label="Verandah");
  const pairs=[["Start","door:Start"],["door:Start","j0"],["j0","j1"],["j1","j2"],["j1","door:Middle"],
    ["door:Middle","Middle"],["j2","door:End"],["door:End","End"]];
  const fixed:Graph={nodes,edges:pairs.map(([from,to])=>({from,to,type:"corridor",confirmed:true})),
    venues:[],floors:[{id:"A-ground",block:"A",level:0,label:"Ground Floor"}],entrances:[]};
  const forward=findRoute(fixed,"Start","End"), backward=findRoute(fixed,"End","Start");
  assert.equal(forward.status,"ok");assert.equal(backward.status,"ok");
  if (forward.status==="ok" && backward.status==="ok") {
    assert.ok(forward.steps[0].directions.includes("Pass Middle on your left."));
    assert.ok(backward.steps[0].directions.includes("Pass Middle on your right."));
    assert.equal(forward.steps[0].directions.at(-1),"You have reached End.");
  }
});

test("directions from the B Block stairs only name rooms along the travelled verandah",()=>{
  const stairs="B-first:stair:centre";
  const forward=route(stairs,"B-205").steps[0].directions;
  assert.deepEqual(forward,[
    "Walk along the verandah.",
    "Pass B-201 and B-203 on your left.",
    "Enter B-205.",
    "You have reached B-205."
  ]);
  assert.ok(!forward.some(line=>line.includes("B-200")),"B-200 is behind the start");
  const reverse=route("B-205",stairs).steps[0].directions;
  assert.ok(reverse.includes("Pass B-203 and B-201 on your right."));
  assert.ok(!reverse.some(line=>line.includes("B-200")),"B-200 is beyond the destination");
  const adjacent=route("B-203","B-205").steps[0].directions;
  assert.ok(!adjacent.some(line=>line.startsWith("Turn near") || line.includes("near B-203")));
  assert.ok(adjacent.includes("Enter B-205."));
});
test("facility finder chooses the lowest confirmed route",()=>{
  for (const [from,type] of [["A-107","toilet"],["B-304(a)","toilet"],["A-101","canteen"]] as const) {
    const selected=nearestFacility(graph,from,type);assert.ok(selected);
    const actual=route(from,selected.nodeId).cost;
    for (const candidate of graph.venues.filter(v=>v.facility===type)) {
      const r=findRoute(graph,from,candidate.nodeId);
      if (r.status==="ok") assert.ok(actual<=r.cost);
    }
  }
});
test("QR points refer to graph nodes and only real plans are offered",()=>{
  const points=JSON.parse(readFileSync("src/venues/data/qr-points.json","utf8")) as {nodeId:string}[];
  assert.equal(points.length,8);
  for (const p of points) assert.ok(graph.nodes.some(n=>n.id===p.nodeId),p.nodeId);
  const plans=floors.filter(f=>f.hasPlan!==false && f.rooms.length+f.toilets.length+f.facilities.length>0);
  const a=plans.find(f=>f.block==="A" && f.level===2)!;
  for (let n=301;n<=308;n++) assert.ok([...a.rooms,...a.toilets,...a.facilities].some(r=>r.label.startsWith("A-"+n)),"A-"+n);
  assert.ok(plans.every(f=>f.id!=="A-first" && f.id!=="C-ground"));
});
