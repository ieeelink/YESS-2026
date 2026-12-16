import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { crossesPolygon, inPolygon, shapePoints } from "../src/venues/geometry.ts";
import type { Box, Floor, Point } from "../src/venues/types.ts";
import { floors } from "./load-venue-data.ts";

const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
const insideBox=([x,y,w,h]:Box,[X,Y,W,H]:Box)=>x>=X && y>=Y && x+w<=X+W && y+h<=Y+H;
function overlap(a:Point[],b:Point[]):boolean {
  // Shared walls have zero area and are permitted.
  if (a.some(p=>inPolygon(p,b,false)) || b.some(p=>inPolygon(p,a,false))) return true;
  const interior=(ps:Point[]):Point|undefined=>{
    const mean:Point=[ps.reduce((s,p)=>s+p[0],0)/ps.length,ps.reduce((s,p)=>s+p[1],0)/ps.length];
    if (inPolygon(mean,ps,false)) return mean;
    for (let i=0;i<ps.length;i++) {
      const a=ps[i],b=ps[(i+1)%ps.length],mid:Point=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
      if (!len) continue;
      for (const sign of [-1,1]) {
        const p:Point=[mid[0]-sign*dy/len*.01,mid[1]+sign*dx/len*.01];
        if (inPolygon(p,ps,false)) return p;
      }
    }
  };
  const p=interior(a),q=interior(b);
  if ((p && inPolygon(p,b,false)) || (q && inPolygon(q,a,false))) return true;
  return a.some((p,i)=>crossesPolygon(p,a[(i+1)%a.length],b)) ||
    b.some((p,i)=>crossesPolygon(p,b[(i+1)%b.length],a));
}
export function validateGeometry(all:Floor[],printed:Record<string,string[]>):string[] {
  const errors:string[]=[];
  for (const f of all) {
    if (f.hasPlan===false) continue;
    if (!f.planSource || !printed[f.id]) { errors.push(f.id+": missing source plan"); continue; }
    const text=normalize(printed[f.id].join(" "));
    const words=new Set(printed[f.id].map(normalize));
    // The basement labels say ROOM FOR MALE/FEMALE without the word TOILET.
    const washroomLabels=printed[f.id].filter(w=>/TOILET|^W\/?C$/i.test(w) ||
      (f.id==="B-basement" && /^(MALE|FEMALE)$/i.test(w))).length;
    if (f.toilets.length!==washroomLabels) errors.push(`${f.id}: ${f.toilets.length} washrooms for ${washroomLabels} printed labels`);
    const shapes=[...f.rooms,...f.toilets,...f.facilities];
    for (const r of shapes) {
      if (r.source!=="plan") errors.push(r.id+": missing plan source");
      if (!r.sourceLabel || (!text.includes(normalize(r.sourceLabel)) &&
        !r.sourceLabel.split(/\s+/).every(w=>words.has(normalize(w))))) errors.push(r.id+": label absent from PDF text");
      if (!r.labelOnly && !r.sharedWith && !insideBox(r.box,f.viewBox)) errors.push(r.id+": outside viewBox");
      if (!r.labelOnly && !r.sharedWith && !r.planBox) errors.push(r.id+": missing planBox");
      if (r.planPoints?.some(([x,y])=>!insideBox([x,y,0,0],f.viewBox))) errors.push(r.id+": polygon outside viewBox");
    }
    const rooms=[...shapes.filter(r=>!r.labelOnly && !r.sharedWith),
      ...f.areas.filter(a=>a.kind==="room").map(a=>({...a,id:a.id ?? a.label}))];
    for (let i=0;i<rooms.length;i++) for (let j=i+1;j<rooms.length;j++) {
      const a=rooms[i], b=rooms[j];
      const [x,y,w,h]=a.box,[X,Y,W,H]=b.box;
      if (Math.min(x+w,X+W)<=Math.max(x,X) || Math.min(y+h,Y+H)<=Math.max(y,Y)) continue;
      if (overlap(shapePoints(a.box,a.planPoints),shapePoints(b.box,b.planPoints))) errors.push(f.id+": overlapping "+a.id+" / "+b.id);
    }
    for (const s of [...f.corridors,...f.stairs,...f.lifts,...f.areas]) {
      if ("hidden" in s && s.hidden) continue;
      if (s.source!=="plan") errors.push(f.id+": drawn shape without plan source");
      if (!insideBox(s.box,f.viewBox)) errors.push(f.id+": drawn shape outside viewBox");
    }
    for (const a of f.areas) if (a.kind==="room" && !text.includes(normalize(a.label)) &&
      !a.label.split(/\s+/).every(w=>words.has(normalize(w)))) errors.push(f.id+": area label absent from PDF text: "+a.label);
    for (const l of f.labels) if (l.source!=="plan") errors.push(f.id+": label without plan source");
  }
  return errors;
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const printed=JSON.parse(readFileSync("src/venues/data/plan-text.json","utf8")) as Record<string,string[]>;
  const errors=validateGeometry(floors,printed);
  if (errors.length) { console.error(errors.join("\n")); process.exitCode=1; }
  else console.log("Plan geometry validation passed.");
}
