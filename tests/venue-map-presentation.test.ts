import test from "node:test";
import assert from "node:assert/strict";
import { campus, floors } from "../scripts/load-venue-data.ts";
import { buildGraph } from "../src/venues/graph.ts";
import { findRoute } from "../src/venues/routing/route.ts";
import { activeCampusEntries, floorRoutePoints, roomTextLayout, routePresentationErrors } from "../src/venues/map-presentation.ts";
import { renderFloor } from "../src/venues/render-floor.ts";
import { campusRouteMarkMarkup, routeMarkMarkup } from "../src/venues/map-marks.ts";
import { navigationStyle } from "../src/venues/navigation-style.ts";
import { validateMapPresentation } from "../scripts/validate-map-presentation.ts";

const graph=buildGraph(floors,campus);
test("navigation uses directional chevrons and a dashed guide in the existing palette",()=>{
  const points:[number,number][]=[[40,50],[100,50]];
  const route=routeMarkMarkup(points,1);
  assert.ok(route.includes(`stroke="${navigationStyle.route}"`));
  assert.ok(route.includes('points="40,50 100,50"'));
  assert.match(route,/stroke-dasharray="4 8"/);
  assert.match(route,/data-route-chevron=""[^>]*rotate\(0\)/);
  assert.match(routeMarkMarkup([[100,50],[40,50]],1),/data-route-chevron=""[^>]*rotate\(180\)/);
  assert.match(routeMarkMarkup([[0,0],[0,80]],1),/data-route-chevron=""[^>]*rotate\(90\)/);
  assert.doesNotMatch(routeMarkMarkup(points,1,undefined,false,undefined,false),/You are here/);
  const marks=campusRouteMarkMarkup([{point:points[0],label:"Exit A Block",start:true},
    {point:points[1],label:"Enter B Block",start:false}],1,[0,0,200,120],points);
  assert.match(marks,/Exit A Block/);
  assert.match(marks,/Enter B Block/);
  assert.match(marks,/M0 -8 L8 0 0 8 -8 0Z/);
});
test("acceptance routes draw orthogonally within walls and have named directions",()=>{
  assert.deepEqual(validateMapPresentation(floors,graph),[]);
});
test("B-104 has a full highlight and room labels are protected",()=>{
  const floor=floors.find(f=>f.id==="B-ground")!,route=findRoute(graph,"B-101","B-104");
  assert.equal(route.status,"ok");if (route.status!=="ok") return;
  const step=route.steps[0],points=floorRoutePoints(floor,step)!;
  assert.ok(points.length>2);
  assert.deepEqual(routePresentationErrors(floor,points,step),[]);
  const room=floor.rooms.find(r=>r.id==="B-104")!,box=roomTextLayout(room,floor).boxes[0];
  const p:[number,number]=[box[0]+box[2]/2,box[1]+box[3]/2];
  assert.ok(routePresentationErrors(floor,[[p[0]-200,p[1]],[p[0]+200,p[1]]],step).some(e=>e.includes("label")));
  assert.ok(routePresentationErrors(floor,[[0,0],[100,100]],step).includes("diagonal route segment"));
});

test("all gate routes draw their indoor legs and reach the selected staircase or lift",()=>{
  let changes=0;
  for (const venue of graph.venues) for (const [from,to] of [["campus:gate",venue.id],[venue.id,"campus:gate"]]) {
    const route=findRoute(graph,from,to);
    if (route.status!=="ok") continue;
    for (const map of route.steps.flatMap(step=>[
      ...(step.floorMaps ?? [step]),...(step.insideMaps ?? (step.inside ? [step.inside] : []))
    ])) {
      if (map.mapRef==="campus") continue;
      const ref=map.mapRef, floor=floors.find(f=>f.block===ref.block && f.level===ref.floor)!;
      const path=floorRoutePoints(floor,map);
      assert.ok(path?.length,from+" → "+to+" "+floor.id+" approach");
      assert.deepEqual(routePresentationErrors(floor,path,map),[]);
      if (!map.floorChange) continue;
      const landing=[...floor.stairs,...floor.lifts].find(s=>
        floor.block+":"+(floor.lifts.includes(s)?"lift":"stair")+":"+s.shaft===map.floorChange!.viaStairId);
      assert.ok(landing,from+" → "+to+" landing");
      assert.deepEqual(path[path.length-1],landing.point,from+" → "+to+" reaches landing");
      if (map.polyline.length>1) assert.ok(path.length>1,from+" → "+to+" visible approach");
      changes++;
    }
  }
  assert.ok(changes>100);
});

test("transfers between staircases expose each floor's highlighted approach",()=>{
  for (const [from,to,inside] of [["campus:gate","F-201",false],["F-201","campus:gate",true]] as const) {
    const route=findRoute(graph,from,to);
    assert.equal(route.status,"ok");if (route.status!=="ok") continue;
    const maps=inside ? route.steps[0].insideMaps : route.steps[1].floorMaps;
    assert.ok(maps && maps.length>=2);
    assert.ok(maps[0].floorChange && maps[1].polyline.length>1);
    const transferFloor=floors.find(f=>f.id===maps[0].floorChange!.to)!;
    assert.deepEqual(maps[1].mapRef,{block:transferFloor.block,floor:transferFloor.level});
    assert.equal(maps[0].endMarker.id,maps[1].startMarker.id);
    assert.notEqual(maps[0].mapRef,maps[1].mapRef);
  }
});

test("B Block routes enter and exit beside B-113 and reach the north-west stairs",()=>{
  const floor=floors.find(f=>f.id==="B-ground")!;
  const entry=floor.entries.find(e=>e.id===campus.entries.find(e=>e.block==="B")?.floorEntry)!;
  assert.deepEqual(entry.point,[864,487]);
  assert.equal(entry.corridor,"B-ground:west");
  assert.match(renderFloor(floor,graph),/aria-label="B-113 side entrance"/);
  for (const [from,to,inbound] of [["campus:gate","B-201",true],["B-201","campus:gate",false]] as const) {
    const route=findRoute(graph,from,to);
    assert.equal(route.status,"ok");if (route.status!=="ok") continue;
    const maps=route.steps.flatMap(s=>[...(s.floorMaps ?? [s]),...(s.insideMaps ?? [])]);
    const ground=maps.find(m=>m.mapRef!=="campus" && m.mapRef.block==="B" && m.mapRef.floor===0)!;
    const path=floorRoutePoints(floor,ground)!;
    const stair=floor.stairs.find(s=>s.shaft==="north-west")!;
    assert.deepEqual(path[inbound?0:path.length-1],entry.point);
    assert.deepEqual(path[inbound?path.length-1:0],stair.point);
    assert.deepEqual(routePresentationErrors(floor,path,ground),[]);
    if (inbound) assert.equal(ground.floorChange?.viaStairId,"B:stair:north-west");
  }
});
test("stairs, event accents and campus entrance markers are drawn from their data",()=>{
  const floor=floors.find(f=>f.id==="B-ground")!;
  const svg=renderFloor(floor,graph,false,{eventIds:new Set(["B-104"])});
  assert.match(svg,/data-stair="B-ground:stair:/);
  assert.match(svg,/STAIRS/);
  assert.match(svg,/clipPath id="event-B-104"/);
  assert.doesNotMatch(svg,/clipPath id="event-B-101"/);
  const route=findRoute(graph,"A-304(a)","B-104");
  assert.equal(route.status,"ok");if (route.status!=="ok") return;
  assert.deepEqual([...activeCampusEntries(graph,route.steps[0])].sort(),["campus:A:entry","campus:B:entry"]);
});
