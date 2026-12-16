import json
from pathlib import Path
base=Path('src/data/venues')
nodes=json.loads((base/'nodes.json').read_text())
edges=json.loads((base/'edges.json').read_text())
buildings=json.loads((base/'buildings.json').read_text())
venues=json.loads((base/'venues.json').read_text())
name={n['id']:n['label'] for n in nodes}
outdoor=[e for e in edges if e.get('approximate') and e['type'] in ('road','passage')]
indoor=[e for e in edges if e.get('approximate') and e['type'] not in ('road','passage')]
rooms={b['shortCode']:sum(n['type']=='room' and n['buildingId']==b['id'] for n in nodes) for b in buildings}
lines=['# Venue map routing and verification notes','',
'The campus overview uses the supplied `docs/maps/YESS_Campus_Map_Original_Vector.pdf` layout, rotated into a landscape viewport without stretching the drawing. D/E/H/K floor sheets are rendered from the supplied combined floor-plan PDF; new room marker centers come from printed room labels. Outdoor paths are a separate graph overlay.','',
f'## Approximate outdoor edges to verify on site ({len(outdoor)})','']
lines += [f"- `{e['from']}` ({name.get(e['from'],e['from'])}) ↔ `{e['to']}` ({name.get(e['to'],e['to'])}) [{e['type']}]" for e in outdoor]
lines += ['',f'## Approximate indoor links ({len(indoor)})','']
lines += [f"- `{e['from']}` ({name.get(e['from'],e['from'])}) ↔ `{e['to']}` ({name.get(e['to'],e['to'])}) [{e['type']}]" for e in indoor]
lines += ['', '## Entrance placement','', 'All nine block entries are represented on the campus map. A/B/C/F/G and D/E/H/K entry-to-road attachments are approximate because the campus sheet does not mark each architectural doorway at room-level precision. D/E/H/K floor exits use the labeled entrances or ramps in their source floor plans. No block entry is omitted.', '', '## Destination coverage and known limits','',
'- Before this fix, `venues.json` was empty and the UI exposed only 15 room nodes as destinations. Newly added named points are MBCET Main Gate, Registration Desk, F-100 entrance, Canteen, C Block Library, and OAT. Added rooms are D-07, E-11, H-101 through H-105, H-002, H-003, and K-02.',
f"- Current catalog: {len(venues)} records ({sum(n['type']=='room' for n in nodes)} room nodes and {len(venues)-sum(n['type']=='room' for n in nodes)} named destinations).", '- Indexed room counts by block:']
lines += [f'- {block}: {count}' for block,count in rooms.items()]
lines += ['', '- The source plans contain additional room labels not yet in the graph/catalog. Reconcile repeated room labels and add remaining rooms when their floor, label position, and walkable indoor connection can be mapped from the drawings.', '- QR placements remain empty until their physical positions are supplied. Event-to-venue assignments remain unassigned until organisers provide them.']
(base/'TODO.md').write_text('\n'.join(lines)+'\n',encoding='utf8')
print(f'Wrote {len(outdoor)} approximate outdoor edges and {len(indoor)} approximate indoor links.')
