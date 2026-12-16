import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { findRoute } from "../src/lib/routing/route.ts";
import { compareStartOptions, indoorStartOptions } from "../src/lib/routing/start-options.ts";
import type { VenueEdge, VenueNode } from "../src/lib/routing/types.ts";

const readData = <T>(name: string): T => JSON.parse(readFileSync(new URL(`../src/data/venues/${name}.json`, import.meta.url), "utf8")) as T;
const campusNodes = readData<VenueNode[]>("nodes");
const campusEdges = readData<VenueEdge[]>("edges");
const campusBuildings = readData<{ id: string; shortCode: string; exitNodeIds: string[] }[]>("buildings");
const campusVenues = readData<{ venueId: string; nodeId: string; buildingId: string; displayName: string }[]>("venues");
const campusFloors = readData<{ id: string; buildingId: string; svgFile: string | null }[]>("floors");
const quickPicks = readData<{ id: string; label: string }[]>("quick-picks");
const campusSvg = readFileSync(new URL("../public/venue-maps/campus.svg", import.meta.url), "utf8");
const campusNode = (needle: string) => {
  const key = needle.toLowerCase().replace(/[^a-z0-9]/g, "");
  const values = (item: VenueNode) => [item.id, item.label, ...item.aliases].map(value => value.toLowerCase().replace(/[^a-z0-9]/g, ""));
  return campusNodes.find(item => item.type === "room" && values(item).includes(key))
    ?? campusNodes.find(item => values(item).includes(key))
    ?? campusNodes.find(item => values(item).some(value => value.includes(key)));
};

const node = (id: string, type: VenueNode["type"], buildingId: string, floorId: string | null, x = 0): VenueNode => ({ id, type, buildingId, floorId, x, y: 0, label: id, aliases: [] });
const edge = (from: string, to: string, type: VenueEdge["type"], bidirectional = true): VenueEdge => ({ from, to, type, bidirectional });

describe("verified graph routing behavior", () => {
  it("routes on the same floor and returns an indoor leg", () => {
    const nodes = [node("r1", "room", "A", "A-ground"), node("j", "junction", "A", "A-ground", 4), node("r2", "room", "A", "A-ground", 8)];
    const result = findRoute("r1", "r2", nodes, [edge("r1", "j", "corridor"), edge("j", "r2", "verandah")]);
    assert.equal(result.ok, true); if (result.ok) { assert.deepEqual(result.nodeIds, ["r1", "j", "r2"]); assert.equal(result.legs[0].kind, "indoor"); assert.equal(result.steps, 2); }
  });
  it("routes between floors through a confirmed stair connector", () => {
    const nodes = [node("a", "room", "B", "B-ground"), node("s0", "stair", "B", "B-ground"), node("s1", "stair", "B", "B-first"), node("b", "room", "B", "B-first")];
    const result = findRoute("a", "b", nodes, [edge("a", "s0", "corridor"), edge("s0", "s1", "stair"), edge("s1", "b", "corridor")]);
    assert.equal(result.ok, true); if (result.ok) assert.ok(result.legs.some(leg => leg.kind === "connector" && leg.connector === "stairs"));
  });
  it("routes between buildings over a confirmed outdoor road", () => {
    const nodes = [node("a", "entrance", "A", "A-ground"), node("road", "road", "A", null, 5), node("b", "entrance", "B", "B-ground", 10)];
    const result = findRoute("a", "b", nodes, [edge("a", "road", "passage"), edge("road", "b", "road")]);
    assert.equal(result.ok, true); if (result.ok) assert.ok(result.legs.some(leg => leg.kind === "outdoor"));
  });
  it("prefers stairs by default; step-free routing takes the available lift", () => {
    const nodes = [node("a", "junction", "A", "A-ground"), node("stairs", "stair", "A", "A-first", 5), node("lift", "lift", "A", "A-first", 1), node("b", "room", "A", "A-first", 6)];
    const edges = [edge("a", "stairs", "stair"), edge("stairs", "b", "corridor"), edge("a", "lift", "lift"), edge("lift", "b", "corridor")];
    const standard = findRoute("a", "b", nodes, edges); const accessible = findRoute("a", "b", nodes, edges, true);
    assert.equal(standard.ok, true); assert.equal(accessible.ok, true);
    if (standard.ok && accessible.ok) { assert.ok(standard.nodeIds.includes("stairs")); assert.ok(accessible.nodeIds.includes("lift")); }
  });
  it("reports blocked and disconnected routes without inventing connections", () => {
    const nodes = [node("a", "room", "A", "A-ground"), node("b", "room", "A", "A-ground")];
    const result = findRoute("a", "b", nodes, [{ ...edge("a", "b", "corridor"), blocked: true }]);
    assert.equal(result.ok, false); if (!result.ok) assert.equal(result.reason, "no-path");
  });

  it("routes all requested examples over the seeded campus graph", () => {
    const examples = [
      ["campus-main-gate", "A-101"], ["A-101", "campus-main-gate"], ["campus-main-gate", "A-304(a)"], ["A-304(a)", "campus-main-gate"], ["campus-main-gate", "F-100"], ["F-100", "campus-main-gate"], ["campus-botanical-garden", "F-100"],
      ["B-104(a)", "A-304(a)"], ["A-304(a)", "B-104(a)"], ["C-201", "F-100"], ["F-100", "C-201"],
      ["G-304", "B-303"], ["B-303", "G-304"], ["H-101", "F-100"], ["F-100", "H-101"],
      ["K-02", "B-104(a)"], ["B-104(a)", "K-02"], ["A-109", "A-303"], ["A-308", "A-301"],
    ];
    for (const [from, to] of examples) {
      const result = findRoute(from, to, campusNodes, campusEdges, false, campusBuildings);
      assert.equal(result.ok, true, `${from} → ${to}: ${result.ok ? "" : result.message}`);
    }
    const crossBuilding = findRoute("B-104(a)", "A-304(a)", campusNodes, campusEdges, false, campusBuildings);
    assert.equal(crossBuilding.ok, true);
    if (crossBuilding.ok) {
      assert.ok(crossBuilding.legs.some(leg => leg.kind === "indoor"));
      assert.ok(crossBuilding.legs.some(leg => leg.kind === "connector" && leg.connector === "stairs"));
      assert.ok(crossBuilding.legs.some(leg => leg.kind === "outdoor"));
      assert.ok(crossBuilding.legs.filter(leg => leg.kind === "outdoor").every(leg => leg.nodeIds.includes("campus-B-A-passage-a") || leg.nodeIds.includes("campus-B-A-passage-b")), "B–A uses its mapped direct passage");
    }
    const betweenFloors = findRoute("A-109", "A-303", campusNodes, campusEdges, false, campusBuildings);
    assert.equal(betweenFloors.ok, true);
    if (betweenFloors.ok) assert.ok(betweenFloors.legs.some(leg => leg.kind === "connector" && leg.connector === "stairs"));
    const sameFloor = findRoute("A-308", "A-301", campusNodes, campusEdges, false, campusBuildings);
    assert.equal(sameFloor.ok, true);
    if (sameFloor.ok) assert.ok(!sameFloor.legs.some(leg => leg.kind === "connector"));
  });

  it("routes from any seeded start node back to the main gate", () => {
    const unreachable = campusNodes.flatMap(item => {
      const result = findRoute(item.id, "campus-main-gate", campusNodes, campusEdges, false, campusBuildings);
      return result.ok ? [] : [`${item.id}: ${result.message}`];
    });
    console.log("Seeded start nodes unable to route to MBCET Main Gate:", unreachable.length ? unreachable.join("; ") : "none (0)");
    assert.deepEqual(unreachable, []);
  });

  it("provides an explicit building-exit fallback when indoor start links are absent", () => {
    const nodes = [node("B-room", "room", "B", "B-ground"), node("B-exit", "exit", "B", "B-ground", 4), node("dest", "room", "A", "A-ground", 10)];
    const result = findRoute("B-room", "dest", nodes, [edge("B-exit", "dest", "road")], false, [{ id: "B", shortCode: "B", exitNodeIds: ["B-exit"] }]);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.fallback, true);
      assert.match(result.notice ?? "", /We don't have a confirmed connection/);
      assert.match(result.legs[0].instruction, /Exit B via the nearest ground-floor exit/);
    }
  });

  it("matches the required start-search aliases", () => {
    assert.equal(campusNode("B-104")?.id, "B-104");
    const shannonMatches = campusNodes.filter(item => [item.id, item.label, ...item.aliases].some(value => value.toLowerCase().replace(/[^a-z0-9]/g, "").includes("shannon")));
    assert.ok(shannonMatches.some(item => ["B-104", "B-104(a)"].includes(item.id)));
    assert.equal(campusNode("main gate")?.id, "campus-main-gate");
    assert.equal(campusNode("olympia")?.id, "F-100");
    assert.equal(campusNode("G409")?.id, "G-409");
    assert.equal(campusNode("C-003")?.floorId, "H-ground");
  });

  it("keeps the six key places first and lists rooms only in floor groups", () => {
    assert.deepEqual(quickPicks.map(item => item.label), ["MBCET Main Gate", "Registration Desk (F Block)", "Main Auditorium entrance (F-100)", "Canteen (F-001)", "Library (C Block)", "Basketball court / OAT"]);
    const indoorStarts=campusNodes.filter(item=>item.type==="room"&&item.buildingId&&item.floorId);
    assert.ok(indoorStarts.length>0);
    assert.deepEqual(new Set(indoorStartOptions(campusNodes, "G", "G-third").map(item=>item.id)), new Set(indoorStarts.filter(item=>item.buildingId==="G"&&item.floorId==="G-third").map(item=>item.id)));
    const ordered=indoorStartOptions(campusNodes,"G","G-third");
    assert.ok(ordered.every(item=>item.type==="room"));
    assert.ok(ordered.every((item,index)=>index===0||compareStartOptions(ordered[index-1],item)<=0));
  });

  it("lists each venue record exactly once and every destination can reach the main gate", () => {
    assert.equal(campusVenues.length, new Set(campusVenues.map(item=>item.venueId)).size);
    assert.ok(campusVenues.every(item=>campusNodes.some(node=>node.id===item.nodeId)));
    const unreachable=campusVenues.filter(venue=>!findRoute(venue.nodeId,'campus-main-gate',campusNodes,campusEdges,false,campusBuildings).ok).map(v=>v.venueId);
    console.log('Seeded destinations unable to route to MBCET Main Gate:',unreachable.length?unreachable.join(', '):'none (0)');
    assert.deepEqual(unreachable,[]);
    assert.ok(campusFloors.filter(floor=>campusNodes.some(node=>node.floorId===floor.id)).every(floor=>Boolean(floor.svgFile)));
  });

  it("provides a clean dark campus schematic with a route layer", () => {
    assert.match(campusSvg,/viewBox="0 0 1100 1300"/);
    assert.match(campusSvg,/A simple dark schematic of campus blocks and connecting roads/);
    assert.match(campusSvg,/class="campus-road"/);
    assert.match(campusSvg,/id="campus-route-layer"/);
    assert.doesNotMatch(campusSvg,/<image\b|data:image|Original floor plan/i);
    for (const label of [">A</text>",">B</text>",">C</text>",">D</text>",">E</text>",">F</text>",">G</text>",">H</text>",">K</text>",">J Chapel</text>",">Management Office</text>",">OAT</text>",">Main Gate</text>",">Mar Ivanios Ground</text>",">Botanical Garden</text>"]) assert.ok(campusSvg.includes(label),`missing campus map label ${label}`);
    for(const [from,to] of [["campus-main-gate","A-304(a)"],["C-201","F-100"],["H-101","F-100"],["K-02","B-104(a)"]]) {
      const result=findRoute(from,to,campusNodes,campusEdges,false,campusBuildings);
      assert.equal(result.ok,true);
      if(result.ok) assert.ok(result.legs.some(leg=>leg.kind==='outdoor'),`${from} → ${to} should have a campus map leg`);
    }
  });

  it("keeps indoor rooms and stairs out of the campus road highlight", () => {
    for (const [from, to] of [["campus-main-gate", "A-101"], ["campus-main-gate", "F-100"], ["B-104", "A-304(a)"], ["B-104", "F-100"], ["C-201", "F-100"], ["C-201", "G-304"], ["G-304", "B-303"], ["H-101", "F-100"], ["K-02", "B-104"]]) {
      const result = findRoute(from, to, campusNodes, campusEdges, false, campusBuildings);
      assert.equal(result.ok, true, `${from} → ${to}`);
      if (result.ok) for (const leg of result.legs.filter(item => item.kind === "outdoor")) {
        const mappedNodes = leg.nodeIds.map(id => campusNodes.find(item => item.id === id)!);
        assert.ok(mappedNodes.every(item => !["room", "lift"].includes(item.type)), `${from} → ${to} campus highlight contains an indoor room`);
        for (let index = 1; index < leg.nodeIds.length; index++) {
          const edge = campusEdges.find(item => (item.type === "road" || item.type === "passage" && item.approximate) && (item.from === leg.nodeIds[index - 1] && item.to === leg.nodeIds[index] || item.bidirectional && item.to === leg.nodeIds[index - 1] && item.from === leg.nodeIds[index]));
          assert.ok(edge, `${from} → ${to} campus highlight must follow road edges`);
        }
      }
    }
  });

  it("indexes every room exactly once as a destination", () => {
    const rooms = campusNodes.filter(item => item.type === "room");
    const destinationNodeIds = campusVenues.map(item => item.nodeId);
    assert.ok(rooms.every(room => destinationNodeIds.filter(id => id === room.id).length === 1), "every room has exactly one destination record");
  });
});
