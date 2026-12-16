import type { Campus, Graph, Point } from "./types.ts";
import { escapeXml } from "./render-floor.ts";

const points = (p: Point[]) => p.map(x => x.join(",")).join(" ");
const text = (p: Point, label: string, size: number, color: string) =>
  `<text x="${p[0]}" y="${p[1]}" text-anchor="middle" dominant-baseline="middle" font-family="system-ui,sans-serif" font-weight="600" font-size="${size}" fill="${color}">${escapeXml(label)}</text>`;

// Keep the highlighted route readable when it passes beneath a rotated sign.
function signIntersectsRoute(way:NonNullable<Campus["wayfinding"]>[number], route:Point[]):boolean {
  const angle=way.angle*Math.PI/180, c=Math.cos(angle), s=Math.sin(angle);
  const local=([x,y]:Point):Point=>[(x-way.point[0])*c+(y-way.point[1])*s,-(x-way.point[0])*s+(y-way.point[1])*c];
  const limits=[(way.label.length*6+6)/2+4,11];
  for (let i=1;i<route.length;i++) {
    const a=local(route[i-1]),b=local(route[i]); let low=0,high=1;
    for (let axis=0;axis<2;axis++) {
      const d=b[axis]-a[axis], limit=limits[axis];
      if (Math.abs(d)<1e-8) {if (Math.abs(a[axis])>limit) {low=1;high=0;break;}}
      else {
        const t1=(-limit-a[axis])/d,t2=(limit-a[axis])/d;
        low=Math.max(low,Math.min(t1,t2));high=Math.min(high,Math.max(t1,t2));
      }
    }
    if (low<=high) return true;
  }
  return false;
}

// Draw centerline marks explicitly so they remain visible in SVG viewers.
function roadCenterline(path: Point[]): string {
  const lengths=path.slice(1).map((p,i)=>Math.hypot(p[0]-path[i][0],p[1]-path[i][1]));
  const total=lengths.reduce((a,b)=>a+b,0), commands:string[]=[];
  for (let start=0;start<total;start+=8) {
    const end=Math.min(total,start+3), parts:string[]=[];
    let offset=0;
    for (let i=0;i<lengths.length;i++) {
      const length=lengths[i], a=path[i], b=path[i+1];
      if (length && offset<end && offset+length>start) {
        const at=(d:number)=>[a[0]+(b[0]-a[0])*d/length,a[1]+(b[1]-a[1])*d/length]
          .map(v=>Math.round(v*100)/100).join(" ");
        if (!parts.length) parts.push("M"+at(Math.max(0,start-offset)));
        parts.push("L"+at(Math.min(length,end-offset)));
      }
      offset+=length;
    }
    if (parts.length) commands.push(parts.join(""));
  }
  return commands.join("");
}

export function renderCampus(campus: Campus, graph?: Graph, debug = false, route?:Point[]): string {
  const junctions = new Map(campus.junctions.map(n => [n.id, n.point]));
  const [left,top,width,height]=campus.viewBox;
  const grid:string[]=[];
  for (let x=Math.ceil(left/35)*35;x<=left+width;x+=35) grid.push(`M${x} ${top}V${top+height}`);
  for (let y=Math.ceil(top/35)*35;y<=top+height;y+=35) grid.push(`M${left} ${y}H${left+width}`);
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${campus.viewBox.join(" ")}" role="img" aria-label="MBCET campus map">`,
    `<rect x="${left}" y="${top}" width="${width}" height="${height}" fill="#111820"/><path d="${grid.join("")}" fill="none" stroke="#23313d" stroke-width="1"/>`];
  for (const feature of campus.features ?? []) {
    const fill = { pond: "#234457", parking: "#27313c", ground: "#203a34", garden: "#234335", court: "#293746" }[feature.kind];
    out.push(`<polygon points="${points(feature.polygon)}" fill="${fill}" stroke="#456052" stroke-width="2"/>`);
  }
  for (const road of campus.roads.filter(r => r.confirmed)) {
    const line=road.nodes.map(id => junctions.get(id)!);
    const p = points(line);
    out.push(`<polyline data-campus-road="${escapeXml(road.id)}" points="${p}" fill="none" stroke="#394854" stroke-width="${road.kind==="walkway"?9:17}" stroke-linecap="round" stroke-linejoin="round"/>`);
    if (road.kind!=="walkway") out.push(`<path data-road-centerline="" d="${roadCenterline(line)}" fill="none" stroke="#a6b7c5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  for (const entry of campus.entries.filter(e => e.confirmed)) {
    const p = junctions.get(entry.road)!;
    out.push(`<polyline points="${points([p,entry.point])}" fill="none" stroke="#394854" stroke-width="8" stroke-linecap="round"/>`);
  }
  for (const landmark of campus.landmarks.filter(l => l.confirmed)) {
    const p = junctions.get(landmark.road)!;
    out.push(`<polyline points="${points([p,landmark.point])}" fill="none" stroke="#394854" stroke-width="8" stroke-linecap="round"/>`);
  }
  for (const block of campus.blocks) {
    out.push(`<polygon points="${points(block.polygon)}" fill="#233140" stroke="#71869b" stroke-width="2.5" stroke-linejoin="round"/>`);
    if (block.labelPoint) out.push(text(block.labelPoint, block.id, 25, "#d5e3ef"));
  }
  for (const entry of campus.entries.filter(e => e.confirmed)) {
    const [x,y]=entry.point;
    out.push(`<g data-campus-entry="${escapeXml(entry.id)}"><title>${escapeXml(entry.evidence ?? entry.block+" Block approach")}</title><circle cx="${x}" cy="${y}" r="3.5" fill="#5ee0ce" stroke="#14202b" stroke-width="1.5"/></g>`);
  }
  for (const landmark of campus.landmarks) {
    if (landmark.hideLabel) continue;
    const offset: Point = landmark.labelPoint ?? landmark.point;
    const labelOffset=Math.hypot(offset[0]-landmark.point[0],offset[1]-landmark.point[1]);
    if (labelOffset>30 && labelOffset<90)
      out.push(`<line x1="${landmark.point[0]}" y1="${landmark.point[1]}" x2="${offset[0]}" y2="${offset[1]+9}" stroke="#587869" stroke-width="1.2"/>`);
    out.push(text(offset, landmark.label, landmark.label.length > 15 ? 15 : 17, "#a6d9bf"));
  }
  for (const way of campus.wayfinding ?? []) {
    if (route && signIntersectsRoute(way,route)) continue;
    const [x,y]=way.point;
    const w=way.label.length*6+6;
    out.push(`<g data-wayfinding="${escapeXml(way.block)}" transform="translate(${x} ${y}) rotate(${way.angle})"><rect x="${-w/2}" y="-7" width="${w}" height="14" rx="3" fill="#17232d"/>${text([0,0],way.label,10,"#b9d5e7")}</g>`);
  }
  if (debug && graph) {
    const nodes = new Map(graph.nodes.map(n => [n.id, n]));
    for (const edge of graph.edges.filter(e => e.type === "road")) {
      const a = nodes.get(edge.from)!, b = nodes.get(edge.to)!;
      out.push(`<line x1="${a.point[0]}" y1="${a.point[1]}" x2="${b.point[0]}" y2="${b.point[1]}" stroke="${edge.confirmed?"#60a5fa":"#f87171"}" stroke-width="3" ${edge.confirmed?"":"stroke-dasharray=\"5 4\""}/>`);
    }
    for (const n of graph.nodes.filter(n => !n.floor)) {
      out.push(`<circle cx="${n.point[0]}" cy="${n.point[1]}" r="4" fill="${n.type === "entry"?"#fbbf24":"#60a5fa"}" stroke="#101820" stroke-width="1"/>`);
    }
  }
  return out.join("") + "</svg>";
}
