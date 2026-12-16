import {readFileSync,writeFileSync} from 'node:fs';
const base='src/data/venues/';
const nodes=JSON.parse(readFileSync(base+'nodes.json','utf8'));
const edges=JSON.parse(readFileSync(base+'edges.json','utf8'));
const buildings=JSON.parse(readFileSync(base+'buildings.json','utf8'));
const venues=JSON.parse(readFileSync(base+'venues.json','utf8'));
const name=id=>nodes.find(n=>n.id===id)?.label??id;
const outdoor=edges.filter(e=>e.approximate&&['road','passage'].includes(e.type));
const indoor=edges.filter(e=>e.approximate&&!['road','passage'].includes(e.type));
const blocks=buildings.map(b=>`${b.shortCode}: ${nodes.filter(n=>n.buildingId===b.id&&n.type==='room').length} indexed rooms`).join('\n');
const text=`# Venue map routing and verification notes

The campus overview uses the supplied \`docs/maps/YESS_Campus_Map_Original_Vector.pdf\` layout, rotated into a landscape viewport without stretching the drawing. New D/E/H/K floor sheets are rendered from the supplied combined floor-plan PDF and their room marker centers come from the printed room labels. Outdoor paths are a graph overlay; the source map image remains unaltered.

## Approximate outdoor edges to verify on site (${outdoor.length})

${outdoor.map(e=>`- `${e.from}` (${name(e.from)}) ↔ `${e.to}` (${name(e.to)}) [${e.type}]`).join('\n')}

## Approximate indoor links (${indoor.length})

${indoor.map(e=>`- `${e.from}` (${name(e.from)}) ↔ `${e.to}` (${name(e.to)}) [${e.type}]`).join('\n')}

## Entrance placement

All nine block entries are represented on the campus map. A/B/C/F/G and D/E/H/K entry-to-road attachments are approximate because the campus sheet does not mark each architectural doorway at room-level precision. D/E/H/K floor exits use the labeled entrances or ramps in their source floor plans. No block entry is currently omitted.

## Destination coverage and known limits

- Before this fix, \`venues.json\` was empty and the UI exposed only the 15 room nodes as destinations. The missing named points were MBCET Main Gate, Registration Desk, F-100 entrance, Canteen, C Block Library, and OAT; floor-plan rooms newly indexed in this change are D-07, E-11, H-101 through H-105, H-002, H-003, and K-02.
- Current catalog: ${venues.length} records (${nodes.filter(n=>n.type==='room').length} rooms and ${venues.length-nodes.filter(n=>n.type==='room').length} named destinations).
- Indexed room counts by block:\n\n${blocks}
- The source plans contain additional room labels that are not yet in the graph/catalog. Reconcile ambiguous repeated labels and add remaining rooms only when their floor, label position, and walkable indoor connection can be mapped from the source drawings.
- QR placements remain empty until their physical positions are supplied. Event-to-venue assignments remain unassigned until organisers provide them.
`;
writeFileSync(base+'TODO.md',text);
console.log(`Wrote ${outdoor.length} approximate outdoor edges and ${indoor.length} indoor links.`);
