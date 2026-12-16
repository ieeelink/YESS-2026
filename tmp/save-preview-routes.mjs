import { readFileSync, writeFileSync } from 'node:fs';
import { findRoute } from '../src/lib/routing/route.ts';
const read = name => JSON.parse(readFileSync(`src/data/venues/${name}.json`, 'utf8'));
const nodes = read('nodes'), edges = read('edges'), buildings = read('buildings');
const cases = [['gate-a','campus-main-gate','A-101'],['gate-f','campus-main-gate','F-100'],['c-f','C-201','F-100'],['g-b','G-304','B-303'],['h-f','H-101','F-100'],['k-b','K-02','B-104']];
const output = {};
for (const [key, from, to] of cases) {
  const route = findRoute(from,to,nodes,edges,false,buildings);
  output[key] = route.ok ? route.legs.filter(leg=>leg.kind==='outdoor').map(leg=>leg.nodeIds.map(id=>{const node=nodes.find(item=>item.id===id);return [node.campusX??node.x,node.campusY??node.y]})) : [];
}
writeFileSync('tmp/pdf-review/routes.json',JSON.stringify(output));
