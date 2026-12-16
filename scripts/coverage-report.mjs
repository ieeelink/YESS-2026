import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findRoute } from "../src/lib/routing/route.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = name => JSON.parse(fs.readFileSync(path.join(root, "src/data/venues", `${name}.json`), "utf8"));
const buildings = read("buildings"), floors = read("floors"), nodes = read("nodes"), edges = read("edges"), venues = read("venues"), exclusions = read("exclusions");
const byId = new Map(nodes.map(node => [node.id, node]));
const roomNodes = nodes.filter(node => node.type === "room");
const destinationIds = new Set(venues.map(venue => venue.nodeId));
const uncovered = roomNodes.filter(node => !destinationIds.has(node.id));
const unreachable = nodes.flatMap(node => {
  const route = findRoute(node.id, "campus-main-gate", nodes, edges, false, buildings);
  return route.ok ? [] : [`${node.id} (${node.label}) — ${route.message}`];
});
const approximateEdges = edges.filter(edge => {
  if (!edge.approximate) return false;
  if (edge.type === "road") return true;
  if (edge.type !== "passage") return false;
  const from = byId.get(edge.from), to = byId.get(edge.to);
  return from?.buildingId !== to?.buildingId || from?.floorId === null || to?.floorId === null;
});
const approximateEntrances = nodes.filter(node => node.approximate && ["entrance", "exit"].includes(node.type));
const approximateLandmarkIds = new Set(approximateEdges.flatMap(edge => [edge.from, edge.to]).filter(id => byId.get(id)?.type === "landmark"));
const approximateLandmarks = [...approximateLandmarkIds].map(id => byId.get(id)).filter(Boolean).sort((a, b) => a.label.localeCompare(b.label));
const affectedBlocks = buildings.filter(building => approximateEntrances.some(node => node.buildingId === building.id));
const floorCounts = buildings.flatMap(building => floors.filter(floor => floor.buildingId === building.id).map(floor => {
  const rooms = roomNodes.filter(node => node.floorId === floor.id);
  return `| ${building.shortCode} | ${floor.label} | ${rooms.length} | ${rooms.filter(node => destinationIds.has(node.id)).length} |`;
}));
const endpoint = id => `${byId.get(id)?.label ?? id} (\`${id}\`)`;
const lines = [
  "# Venue map coverage and verification report", "",
  "Campus background: source plan `docs/maps/YESS_Campus_Map_Original_Vector.pdf`, kept at source proportions and shown in landscape orientation.",
  "Indoor sheets: pages from `docs/maps/A-BLOCK-combined_merged.pdf`.", "",
  `- Buildings: ${buildings.length}; floors: ${floors.length}; indexed room nodes: ${roomNodes.length}; venue records: ${venues.length}.`,
  `- Room nodes without a destination record: ${uncovered.length ? uncovered.map(node => `\`${node.id}\``).join(", ") : "none"}.`,
  `- Start nodes that cannot route to MBCET Main Gate: ${unreachable.length ? unreachable.join("; ") : "none (0)"}.`,
  `- Source-label exclusions reviewed: ${exclusions.excludedRoomLabels.length}.`, "",
  "## Room coverage by block and floor", "",
  "| Block | Floor | Room nodes | Destination records |", "|---|---|---:|---:|", ...floorCounts, "",
  "## Start points that use approximate outdoor links", "",
  `Campus landmarks: ${approximateLandmarks.map(node => node.label).join(", ")}.`,
  `Building room starts use an approximate ground-exit connection in blocks ${affectedBlocks.map(building => building.shortCode).join(", ")}. The individual exit and entrance points are listed below.`, "",
  `## Approximate outdoor links (${approximateEdges.length})`, "",
  "These road, passage and short entrance attachments need on-site organiser confirmation. The source campus plan does not dimension every doorway or walking centerline.", "",
  ...approximateEdges.map(edge => `- ${endpoint(edge.from)} ↔ ${endpoint(edge.to)} [${edge.type}]`), "",
  "## Source labels excluded", "",
  ...exclusions.excludedRoomLabels.map(item => `- ${item.label}: ${item.reason}`), "",
  `## Approximate entrance and exit points (${approximateEntrances.length})`, "",
  ...approximateEntrances.map(node => `- ${node.label} (\`${node.id}\`) · ${buildings.find(building => building.id === node.buildingId)?.shortCode ?? "campus"} · ${floors.find(floor => floor.id === node.floorId)?.label ?? "campus level"}`), "",
  "## Visual previews", "",
  "- [Campus route graph debug overlay](venue-debug-overlay.png)",
  "- [Example route highlights over the source plan](venue-route-preview.png)", "",
  "## Notes", "",
  "The room marker locations are taken from printed source labels. Road centerlines and doorway placements remain marked approximate where the PDFs do not show an unambiguous connection. Confirm those listed links on site before describing them as verified.", "",
];
const report = lines.join("\n");
const destination = path.join(root, "docs/venue-coverage-report.md");
fs.writeFileSync(destination, report);
console.log(`Wrote ${path.relative(root, destination)}; ${roomNodes.length} rooms, ${approximateEdges.length} approximate outdoor links, ${approximateEntrances.length} approximate entrances.`);
if (uncovered.length || unreachable.length) process.exitCode = 1;
