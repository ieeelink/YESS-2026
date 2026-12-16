import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = name => JSON.parse(fs.readFileSync(path.join(root, "src/data/venues", `${name}.json`), "utf8"));
const buildings = read("buildings"), floors = read("floors"), nodes = read("nodes"), edges = read("edges"), venues = read("venues"), qrPoints = read("qr-points");
const errors = [];
function unique(records, name, key = "id") {
  const seen = new Set();
  for (const record of records) { if (!record[key]) errors.push(`${name}: missing ${key}`); else if (seen.has(record[key])) errors.push(`${name}: duplicate ${key} ${record[key]}`); else seen.add(record[key]); }
  return seen;
}
const buildingIds = unique(buildings, "buildings");
const floorIds = unique(floors, "floors");
const nodeIds = unique(nodes, "nodes");
unique(venues, "venues", "venueId");
unique(qrPoints, "qr-points", "qrId");
const edgeKeys = new Set();
const adjacency = new Map(nodes.map(node => [node.id, new Set()]));
for (const floor of floors) {
  if (!buildingIds.has(floor.buildingId)) errors.push(`floor ${floor.id}: unknown building ${floor.buildingId}`);
  if (floor.svgFile && !fs.existsSync(path.join(root, "public", floor.svgFile.replace(/^\//, "")))) errors.push(`floor ${floor.id}: SVG not found at public/${floor.svgFile.replace(/^\//, "")}`);
}
for (const node of nodes) {
  if (node.buildingId && !buildingIds.has(node.buildingId)) errors.push(`node ${node.id}: unknown building ${node.buildingId}`);
  if (node.floorId && !floorIds.has(node.floorId)) errors.push(`node ${node.id}: unknown floor ${node.floorId}`);
  const floor = floors.find(item => item.id === node.floorId);
  if (floor && !floor.svgFile) errors.push(`node ${node.id}: floor ${floor.id} has no SVG`);
}
for (const edge of edges) {
  if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to)) { errors.push(`edge ${edge.from} → ${edge.to}: dangling endpoint`); continue; }
  const key = `${edge.from}>${edge.to}:${edge.type}`;
  if (edgeKeys.has(key)) errors.push(`duplicate edge ${key}`); edgeKeys.add(key);
  adjacency.get(edge.from).add(edge.to);
  if (edge.bidirectional) adjacency.get(edge.to).add(edge.from);
}
for (const node of nodes) if (!adjacency.get(node.id).size) errors.push(`node ${node.id}: has no edges`);
for (const venue of venues) if (!nodeIds.has(venue.nodeId)) errors.push(`venue ${venue.venueId}: unknown node ${venue.nodeId}`);
for (const qr of qrPoints) if (!nodeIds.has(qr.nodeId)) errors.push(`QR ${qr.qrId}: unknown node ${qr.nodeId}`);
function reaches(start, target) { const seen = new Set([start]), queue = [start]; while (queue.length) { const node = queue.shift(); if (node === target) return true; for (const next of adjacency.get(node) ?? []) if (!seen.has(next)) { seen.add(next); queue.push(next); } } return false; }
for (let i = 0; i < venues.length; i++) for (let j = i + 1; j < venues.length; j++) if (!reaches(venues[i].nodeId, venues[j].nodeId) && !reaches(venues[j].nodeId, venues[i].nodeId)) errors.push(`venues ${venues[i].venueId} and ${venues[j].venueId}: unreachable from one another`);
if (errors.length) { console.error(`Venue data validation failed:\n- ${errors.join("\n- ")}`); process.exitCode = 1; }
else console.log(`Venue data valid: ${buildings.length} buildings, ${floors.length} floors, ${nodes.length} nodes, ${edges.length} edges, ${venues.length} venues, ${qrPoints.length} QR points.`);
