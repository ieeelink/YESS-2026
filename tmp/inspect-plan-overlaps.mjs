import fs from "node:fs";
import {withWashrooms} from "../src/venues/washrooms.ts";
import {crossesPolygon, inPolygon, shapePoints} from "../src/venues/geometry.ts";
const d="tmp/venue-plan-export",raw=fs.readdirSync(d).filter(n=>/^[A-Z]-.+\.json$/.test(n)).map(n=>JSON.parse(fs.readFileSync(d+"/"+n)));
const floors=withWashrooms(raw,JSON.parse(fs.readFileSync(d+"/washrooms.json")));
for (const f of floors) {
  if (!f.planSource) continue;
  const rooms=[...f.rooms,...f.toilets,...f.facilities].filter(r=>!r.labelOnly && !r.sharedWith);
  const src=p=>[Math.round((p[0]+f.planSource.cropPixels[0])*1900/9362*10)/10,Math.round((p[1]+f.planSource.cropPixels[1])*1344/6623*10)/10];
  for(let i=0;i<rooms.length;i++) for(let j=i+1;j<rooms.length;j++) {
    const a=rooms[i],b=rooms[j],A=shapePoints(a.box,a.planPoints),B=shapePoints(b.box,b.planPoints);
    const overlaps=A.some((p,k)=>crossesPolygon(p,A[(k+1)%A.length],B))||B.some((p,k)=>crossesPolygon(p,B[(k+1)%B.length],A));
    if(overlaps) console.log(f.id,a.id,b.id,JSON.stringify(A.map(src)),JSON.stringify(B.map(src)));
  }
}
