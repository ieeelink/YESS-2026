import { readFileSync, writeFileSync } from 'node:fs';
const nodesPath = 'src/data/venues/nodes.json';
const edgesPath = 'src/data/venues/edges.json';
const nodes = JSON.parse(readFileSync(nodesPath, 'utf8'));
const edges = JSON.parse(readFileSync(edgesPath, 'utf8'));
const obsoleteRoadIds = new Set(['campus-powerhouse-east', 'campus-powerhouse-south']);
for (let i = nodes.length - 1; i >= 0; i--) if (obsoleteRoadIds.has(nodes[i].id)) nodes.splice(i, 1);
for (let i = edges.length - 1; i >= 0; i--) if (obsoleteRoadIds.has(edges[i].from) || obsoleteRoadIds.has(edges[i].to)) edges.splice(i, 1);
// Coordinates below use the supplied PDF page coordinate system, rotated into the
// landscape SVG viewBox (x = 1448 - sourceY, y = sourceX). Road junctions and
// door links stay explicitly approximate until an on-site walk verifies them.
const positions = {
  'campus-main-gate': [199, 542],
  'campus-mar-ivanios-ground': [581, 987],
  'campus-parking': [348, 630],
  'campus-botanical-garden': [1168, 814],
  'campus-j-block-chapel': [1193, 752],
  'campus-management-office': [1191, 666],
  'campus-rain-water-harvesting': [684, 702],
  'campus-security-cabin-main': [948, 487],
  'campus-security-cabin-north': [1300, 669],
  'campus-power-house': [818, 185],
  'campus-mother-mary-grotto': [181, 600],
  'campus-oat': [958, 570],
  'campus-main-road-west': [648, 330],
  'campus-main-road-north': [1298, 850],
  'campus-main-road-east': [648, 1100],
  'campus-main-road-gate': [258, 515],
  'campus-road-south-west': [388, 380],
  'campus-road-center': [898, 550],
  'campus-road-south-east': [298, 850],
  'campus-road-botanical': [1148, 810],
  'campus-road-H-G': [548, 260],
  'campus-road-G-D': [548, 360],
  'campus-road-D-C': [798, 340],
  'campus-road-K-C': [828, 200],
  'campus-road-C-B': [868, 430],
  'campus-road-B-F': [948, 750],
  'campus-road-F-ground': [698, 900],
  'campus-road-ground-gate': [348, 550],
  'campus-B-A-passage-b': [1088, 620],
  'campus-B-A-passage-a': [1098, 520],
  'campus-C-H-passage': [748, 280],
  'C-library': [833, 305],
  'C-campus-entry': [823, 350],
  'F-campus-entry': [968, 850],
  'A-campus-entry': [1078, 520],
  'B-campus-entry': [848, 600],
  'G-campus-entry': [418, 340],
  'D-campus-entry': [668, 430],
  'E-campus-entry': [648, 400],
  'H-campus-entry': [598, 250],
  'K-campus-entry': [748, 165],
};
// Road spine points are digitized from the visible pavement centerlines in the source plan.
const fromPreview = (x, y) => [x * 1448 / 900, y * 1339.24 / 840];
const tracedRoadPixels = {
  'campus-main-gate': [124, 337],
  'campus-main-road-gate': [160, 350],
  'campus-main-road-west': [300, 310],
  'campus-main-road-north': [430, 310],
  'campus-main-road-east': [750, 430],
  'campus-road-south-west': [250, 350],
  'campus-road-center': [380, 340],
  'campus-road-south-east': [790, 685],
  'campus-road-botanical': [700, 250],
  'C-library': [520, 260],
  'campus-road-ground-gate': [220, 390],
  'campus-road-H-G': [300, 250],
  'campus-road-G-D': [330, 300],
  'campus-road-D-C': [390, 285],
  'campus-road-K-C': [450, 200],
  'campus-road-C-B': [460, 280],
  'campus-road-B-F': [520, 455],
  'campus-road-F-ground': [560, 525],
  'campus-B-A-passage-b': [545, 425],
  'campus-B-A-passage-a': [585, 405],
  'campus-C-H-passage': [410, 270],
  'A-campus-entry': [620, 350], 'B-campus-entry': [520, 450],
  'C-campus-entry': [520, 260], 'D-campus-entry': [435, 310],
  'E-campus-entry': [450, 250], 'F-campus-entry': [550, 570],
  'G-campus-entry': [310, 250], 'H-campus-entry': [350, 180],
  'K-campus-entry': [490, 110],
};
for (const [id, point] of Object.entries(tracedRoadPixels)) positions[id] = fromPreview(...point);
// Landmark centres digitized from the same supplied campus plan raster.
// Points not clearly dimensioned on the source are explicitly approximate.
const landmarkPixels = {
  'campus-oat': [198, 363], 'campus-main-gate': [94, 326],
  'campus-mar-ivanios-ground': [353, 610], 'campus-parking': [202, 393],
  'campus-boys-parking': [198, 409], 'campus-girls-parking': [224, 375],
  'campus-cafeteria': [511, 235], 'campus-security-cabin-main': [119, 316],
  'campus-mother-mary-grotto': [103, 349], 'campus-rain-water-harvesting': [431, 402],
  'campus-j-block-chapel': [775, 420], 'campus-security-cabin-north': [623, 173],
  'campus-botanical-garden': [723, 511], 'campus-management-office': [750, 430],
  'campus-power-house': [232, 106],
};
for (const [id, pixel] of Object.entries(landmarkPixels)) positions[id] = fromPreview(...pixel);
for (const node of nodes) {
  const position = positions[node.id];
  if (position) { node.x = position[0]; node.y = position[1]; }
  if (node.buildingId && node.type === 'entrance') { node.approximate = true; }
  if (node.buildingId && node.type === 'entrance') { node.campusX = node.x; node.campusY = node.y; }
}
const roadSeeds = [
  ['campus-road-A-approach', 'A Block approach road bend', 500, 300],
  ['campus-road-BF-approach', 'B to F Block road bend', 500, 420],
  ['campus-road-A-entry', 'A Block entrance approach', 600, 340],
  ['campus-road-C-entry', 'C Block entrance approach', 500, 255],
  ['campus-road-F-entry', 'F Block entrance approach', 550, 550],
  ['campus-road-east-upper', 'East road upper bend', 560, 275],
  ['campus-road-east-north', 'East road north bend', 650, 215],
  ['campus-road-east-bend', 'East road bend', 770, 320],
  ['campus-road-east-south', 'East road south bend', 770, 540],
  ['campus-powerhouse-access', 'Power House access bend', 260, 90],
  ['campus-powerhouse-road', 'Power House approach road', 320, 70],
  ['campus-powerhouse-north', 'Power House north perimeter road', 380, 55],
  ['campus-k-north-access', 'K Block north perimeter road', 450, 55],
  ['campus-road-H-access', 'H Block access road bend', 350, 200],
  ['campus-road-K-access', 'K Block access road bend', 470, 180],
];
for (const [id, label, px, py] of roadSeeds) {
  const [x, y] = fromPreview(px, py);
  const node = nodes.find(item => item.id === id);
  if (node) { node.x = x; node.y = y; }
  else nodes.push({ id, type: 'road', buildingId: null, floorId: null, x, y, label, aliases: [], approximate: true });
}
const campusPositions = {
  'A2-stair-lobby': fromPreview(620, 350),
  'B-second-passage': fromPreview(520, 450),
  'F-100-entrance': fromPreview(550, 570),
};
for (const [id, [x, y]] of Object.entries(campusPositions)) {
  const node = nodes.find(item => item.id === id);
  if (node) { node.campusX = x; node.campusY = y; node.approximate = true; }
}
const campusLinks = {
  'A-ground-exit': 'A-campus-entry', 'B-ground-exit': 'B-campus-entry',
  'C-ground-exit': 'C-campus-entry', 'F-ground-exit': 'F-campus-entry',
  'G-ground-exit': 'G-campus-entry', 'D-ground-exit': 'D-campus-entry',
  'E-ground-exit': 'E-campus-entry', 'H-ground-exit': 'H-campus-entry',
  'K-ground-exit': 'K-campus-entry',
};
for (const [exitId, entryId] of Object.entries(campusLinks)) {
  const exit = nodes.find(node => node.id === exitId);
  const entry = nodes.find(node => node.id === entryId);
  if (exit && entry) { exit.campusX = entry.x; exit.campusY = entry.y; exit.approximate = true; }
}
for (const node of nodes.filter(item => item.buildingId && item.type === 'landmark' && (item.floorId === null || item.id === 'campus-oat'))) {
  node.campusX = node.x; node.campusY = node.y;
}
const oat = nodes.find(item => item.id === 'campus-oat');
if (oat) { oat.buildingId = null; oat.floorId = null; oat.type = 'landmark'; oat.campusX = undefined; oat.campusY = undefined; }
const addLandmark = (id, label, aliases, sourceX, sourceY, roadId) => {
  if (nodes.some(node => node.id === id)) return;
  const node = { id, type: 'landmark', buildingId: null, floorId: null, x: 1448 - sourceY, y: sourceX, label, aliases, approximate: true };
  nodes.push(node);
  edges.push({ from: id, to: roadId, type: 'road', bidirectional: true, approximate: true });
};
addLandmark('campus-cafeteria', 'Cafeteria', ['canteen'], 375, 626, 'campus-main-road-west');
addLandmark('campus-boys-parking', 'Boys Parking', ['boys parking', 'parking'], 646, 1100, 'campus-road-ground-gate');
addLandmark('campus-girls-parking', 'Girls Parking', ['girls parking', 'parking'], 488, 1114, 'campus-road-ground-gate');

// Rebuild outdoor road edges from the traced street bends. Source plans do not mark
// every block door; those short entrance stubs remain explicitly approximate.
const preserved = edges.filter(edge => edge.type !== 'road' && edge.from !== 'campus-oat' && edge.to !== 'campus-oat');
edges.splice(0, edges.length, ...preserved);
const addRoad = (from, to) => edges.push({ from, to, type: 'road', bidirectional: true, approximate: true });
const roadLinks = [
  ['campus-main-gate','campus-main-road-gate'], ['campus-main-road-gate','campus-road-south-west'], ['campus-road-south-west','campus-road-center'], ['campus-road-center','campus-main-road-north'],
  ['campus-main-road-gate','campus-main-road-west'], ['campus-road-ground-gate','campus-road-south-west'], ['campus-road-ground-gate','campus-parking'], ['campus-road-ground-gate','campus-boys-parking'], ['campus-road-ground-gate','campus-girls-parking'],
  ['campus-main-road-west','campus-road-G-D'], ['campus-road-H-G','campus-road-G-D'], ['campus-road-G-D','campus-road-D-C'], ['campus-road-D-C','campus-main-road-north'], ['campus-road-G-D','G-campus-entry'], ['campus-road-D-C','D-campus-entry'],
  ['campus-main-road-north','campus-road-K-C'], ['campus-road-K-C','campus-road-K-access'], ['campus-road-K-access','K-campus-entry'], ['campus-road-K-C','campus-road-C-B'], ['campus-road-C-B','campus-road-center'], ['campus-road-C-B','C-campus-entry'], ['campus-road-C-B','E-campus-entry'],
  ['campus-road-center','campus-road-A-approach'], ['campus-main-road-north','campus-road-A-approach'], ['campus-road-A-approach','campus-road-A-entry'], ['campus-road-A-entry','A-campus-entry'], ['campus-road-center','campus-road-BF-approach'], ['campus-road-BF-approach','B-campus-entry'], ['campus-road-BF-approach','campus-road-B-F'], ['campus-road-B-F','campus-road-F-ground'], ['campus-road-F-ground','campus-road-F-entry'], ['campus-road-F-entry','F-campus-entry'],
  ['campus-road-C-entry','C-campus-entry'], ['campus-road-C-entry','campus-road-C-B'],
  ['campus-road-H-G','campus-road-H-access'], ['campus-road-H-access','H-campus-entry'], ['campus-road-H-G','G-campus-entry'],
  ['campus-road-A-approach','campus-road-east-upper'], ['campus-road-east-upper','campus-road-east-north'], ['campus-road-east-north','campus-road-botanical'], ['campus-road-botanical','campus-road-east-bend'], ['campus-road-east-bend','campus-main-road-east'], ['campus-main-road-east','campus-road-east-south'], ['campus-road-east-south','campus-road-south-east'],
  ['campus-main-road-east','campus-botanical-garden'], ['campus-main-road-east','campus-j-block-chapel'], ['campus-main-road-east','campus-management-office'], ['campus-road-BF-approach','campus-rain-water-harvesting'], ['campus-road-south-east','campus-mar-ivanios-ground'],
  ['campus-main-road-gate','campus-security-cabin-main'], ['campus-road-east-north','campus-security-cabin-north'], ['campus-powerhouse-access','campus-power-house'], ['campus-powerhouse-access','campus-powerhouse-road'], ['campus-powerhouse-road','campus-powerhouse-north'], ['campus-powerhouse-north','campus-k-north-access'], ['campus-k-north-access','K-campus-entry'], ['campus-main-road-gate','campus-mother-mary-grotto'],
  ['C-campus-entry','campus-cafeteria'], ['campus-road-south-west','campus-oat'],
];
for (const [from, to] of roadLinks) addRoad(from, to);
for (const node of nodes) for (const key of ['x', 'y', 'campusX', 'campusY']) {
  if (typeof node[key] === 'number' && Number.isFinite(node[key])) node[key] = Number(node[key].toFixed(2));
}
writeFileSync(nodesPath, JSON.stringify(nodes, null, 2) + '\n');
writeFileSync(edgesPath, JSON.stringify(edges, null, 2) + '\n');
