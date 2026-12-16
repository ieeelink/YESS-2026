import type { Box, Floor, Graph, Point, Room, WashroomKind } from "./types.ts";
import { inShape, shapePoints } from "./geometry.ts";
import type { RouteMap } from "./routing/route.ts";
import { floorRoutePoints, roomTextLayout } from "./map-presentation.ts";
import { floorMarkMarkup } from "./map-marks.ts";
import { navigationStyle as nav } from "./navigation-style.ts";

export const escapeXml = (value: string) => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
const rect = ([x,y,w,h]: Box, extra: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${extra}/>`;
const line = (a: Point, b: Point, extra: string) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" ${extra}/>`;
const label = (p: Point, text: string, size = 16, color = "#d5e3ef") =>
  `<text x="${p[0]}" y="${p[1]}" text-anchor="middle" dominant-baseline="middle" font-family="system-ui,sans-serif" font-size="${size}" fill="${color}" stroke="#14202b" stroke-width="${size*.17}" stroke-linejoin="round" paint-order="stroke">${escapeXml(text)}</text>`;
const rotateText=(markup:string,p:Point,angle=0)=>angle ? `<g transform="rotate(${angle} ${p[0]} ${p[1]})">${markup}</g>` : markup;
function textSpan(box:Box,points:Point[]|undefined,angle=0):[number,number] {
  const a=angle*Math.PI/180, c=Math.cos(a),s=Math.sin(a), ps=shapePoints(box,points);
  const u=ps.map(([x,y])=>x*c+y*s),v=ps.map(([x,y])=>-x*s+y*c);
  return [Math.max(...u)-Math.min(...u),Math.max(...v)-Math.min(...v)];
}

export const washroomStyles: Record<WashroomKind, { label: string; color: string }> = {
  girls: { label: "Girls", color: "#e9a5df" }, boys: { label: "Boys", color: "#83b8ff" },
  staff: { label: "Staff", color: "#b5c0cd" }, accessible: { label: "Accessible", color: "#b5c0cd" },
  unspecified: { label: "Washroom", color: "#b5c0cd" }
};
export function shapeMarkup(box: Box, points: Point[] | undefined, attrs: string): string {
  return points?.length ? `<polygon points="${points.map(p=>p.join(",")).join(" ")}" ${attrs}/>` : rect(box, attrs);
}
export function roomHighlightMarkup(room:Room, start=false, navigation=false):string {
  if (room.labelOnly || room.sharedWith) return "";
  return shapeMarkup(room.box,room.planPoints,
    start ? `fill="none" stroke="${nav.route}" stroke-width="2" vector-effect="non-scaling-stroke" pointer-events="none"` :
    navigation ? `fill="${nav.route}" fill-opacity=".22" stroke="${nav.route}" stroke-width="2" vector-effect="non-scaling-stroke" pointer-events="none"` :
    'fill="#4ade80" fill-opacity=".28" stroke="#4ade80" stroke-width="2" vector-effect="non-scaling-stroke" pointer-events="none"');
}
function washroomIcon(p: Point, kind: WashroomKind, size: number): string {
  const {label: name,color}=washroomStyles[kind];
  const [x,y]=p, s=size;
  return `<g pointer-events="none"><g transform="translate(${x-s/2} ${y-s*1.25}) scale(${s/20})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="4" r="2.5"/><path d="M6 17v-6q0-3 4-3t4 3v6M10 12v7"/></g>${label([x,y+s*.35],name,s*.63,color)}</g>`;
}

function wrappedLabel(p: Point, text: string, width: number, height: number, size: number, color: string): string {
  const max = Math.max(4, Math.floor(width / (size * .59)));
  const words = (text.length <= max ? text : text.replace(/(?<=\d)(\([a-z]\))$/i, " $1")).split(/\s+/);
  const lines: string[] = [];
  for (const word of words) {
    if (lines.length && (lines[lines.length-1] + " " + word).length <= max) lines[lines.length-1] += " " + word;
    else lines.push(word);
  }
  if (lines.length * size * 1.15 > height) return label(p, text, Math.max(12, Math.min(size, width/(text.length*.58))), color);
  return lines.map((line, i) => label([p[0], p[1] + (i-(lines.length-1)/2)*size*1.15], line, size, color)).join("");
}

export interface FloorPresentation { eventIds?:ReadonlySet<string>; route?:RouteMap }
export function renderFloor(floor: Floor, graph?: Graph, debug = false, options:FloorPresentation={}): string {
  const [,,w] = floor.viewBox;
  const unit = Math.max(1, w/1200);
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${floor.viewBox.join(" ")}" role="img" aria-label="${escapeXml(`${floor.block} Block ${floor.label}`)}">`,
    `<defs><pattern id="stairs" width="${9*unit}" height="${9*unit}" patternUnits="userSpaceOnUse"><path d="M 0 0 V ${9*unit}" stroke="#fbbf24" stroke-opacity=".55" stroke-width="${3*unit}"/></pattern></defs>`];
  const texts:string[]=[];
  for (const c of floor.corridors) {
    if (c.hidden) continue;
    parts.push(shapeMarkup(c.box, c.planPoints, `fill="#2a3744" stroke="#596d80" stroke-width="${1.5*unit}"`));
    // Corridor text is drawn from the source labels in the label layer below.
  }
  for (const room of [...floor.rooms, ...floor.toilets, ...floor.facilities]) {
    if (room.sharedWith) continue;
    const [rx,ry,rw,rh] = room.box;
    parts.push(`<g data-room="${escapeXml(room.id)}">`);
    if (!room.labelOnly) parts.push(shapeMarkup(room.box, room.planPoints,
      `fill="#1d2a36" stroke="#71869b" stroke-width="${2*unit}"`));
    if (options.eventIds?.has(room.id) && !room.labelOnly && rw>0 && rh>0) {
      const clip=`event-${room.id.replace(/[^a-z0-9]/gi,"-")}`;
      parts.push(`<defs><clipPath id="${clip}">${shapeMarkup(room.box,room.planPoints,"")}</clipPath></defs>`);
      parts.push(`<g clip-path="url(#${clip})" pointer-events="none">${rect([rx,ry,4*unit,rh],`fill="#4ade80" fill-opacity=".8"`)}<circle cx="${rx+9*unit}" cy="${ry+9*unit}" r="${3*unit}" fill="#4ade80"/></g>`);
    }
    if (room.washroomKind) {
      texts.push(washroomIcon([rx+rw/2,ry+rh/2],room.washroomKind,Math.min(26*unit,rw*.65,rh*.45)));
      if (/^[A-Z]-\d/i.test(room.label) && room.labelPoint)
        texts.push(label(room.labelPoint,room.label,13*unit,"#d5e3ef"));
      parts.push("</g>");
      continue;
    }
    const layout=roomTextLayout(room,floor);
    const roomText=[rotateText(label(layout.primary,room.printedLabel ?? room.label,layout.font),layout.centre,layout.angle)];
    for (const h of layout.secondary)
      roomText.push(rotateText(label(h.point,h.text,h.size,"#d5e3ef"),layout.centre,layout.angle));
    texts.push(`<g data-label-room="${escapeXml(room.id)}">${roomText.join("")}</g>`);
    parts.push("</g>");
  }
  for (const area of floor.areas) {
    const [ax,ay,aw,ah] = area.box;
    parts.push(shapeMarkup(area.box, area.planPoints, `fill="${area.kind==="room"?"#1d2a36":"#17232e"}" stroke="#405365" stroke-width="${2*unit}"`));
    const p=area.labelPoint ?? [ax+aw/2,ay+ah/2] as Point;
    const [tw,th]=textSpan(area.box,area.planPoints,area.labelAngle);
    const size=Math.max(6*unit,Math.min(17*unit,(tw-5*unit)/(area.label.length*.61),th/1.7));
    texts.push(rotateText(wrappedLabel(p,area.label,tw-5*unit,th-4*unit,size,"#9badbf"),p,area.labelAngle));
  }
  for (const stair of floor.stairs) {
    if (stair.hidden) continue;
    const [x,y,w,h]=stair.box;
    const clip="stair-clip-"+stair.id.replace(/[^a-z0-9]/gi,"-");
    parts.push(`<g data-stair="${escapeXml(stair.id)}"><defs><clipPath id="${clip}">${shapeMarkup(stair.box,stair.planPoints,"")}</clipPath></defs>`+shapeMarkup(stair.box,stair.planPoints,`fill="#f5b301" fill-opacity=".18" stroke="#f5b301" stroke-width="${2*unit}"`));
    parts.push(`<g clip-path="url(#${clip})">`);
    for (let i=1;i<=6;i++) parts.push(line([x+w*.12,y+h*i/8],[x+w*.88,y+h*i/8],`stroke="#f5b301" stroke-width="${unit}"`));
    parts.push("</g></g>");
    texts.push(`<g data-stair-label="${escapeXml(stair.id)}">${label([x+w/2,y+h*.9],"STAIRS",Math.min(12*unit,w/5,h/8),"#ffd166")}</g>`);
  }
  for (const lift of floor.lifts) {
    if (lift.hidden) continue;
    parts.push(`<g data-stair="${escapeXml(lift.id)}">`+shapeMarkup(lift.box, lift.planPoints, `fill="#59421b" stroke="#fbbf24" stroke-width="${2*unit}"`)+"</g>");
    const [lx,ly,lw,lh] = lift.box;
    texts.push(label([lx+lw/2,ly+lh/2],"LIFT",Math.min(12*unit,lw/4,lh/2),"#ffe18a"));
  }
  const corridorLabels=new Set<string>();
  const labelPositions=new Set<string>();
  const path=options.route ? floorRoutePoints(floor,options.route) : undefined;
  for (const item of floor.labels) {
    if (item.secondary && [...floor.rooms,...floor.facilities].some(r=>r.hallName && inShape(item.point,r.box,r.planPoints))) continue;
    if (/^(stairs?|up|dn)$/i.test(item.label)) continue;
    if (/^(verandah|passage|lobby|hallway|porch)$/i.test(item.label)) {
      const positionKey=item.label.toLowerCase()+":"+item.point.join(",");
      if (labelPositions.has(positionKey)) continue;
      labelPositions.add(positionKey);
      const candidates=floor.corridors.filter(c=>inShape(item.point,c.box,c.planPoints));
      const c=candidates.find(c=>c.label.toLowerCase()===item.label.toLowerCase()) ?? candidates[0];
      const key=(c?.id ?? item.point.join(","))+":"+item.label.toLowerCase();
      if (corridorLabels.has(key)) continue;
      corridorLabels.add(key);
      let p=item.point;
      if (c && path?.length) {
        const [a,b]=c.spine;
        const horizontal=Math.abs(b[0]-a[0])>=Math.abs(b[1]-a[1]);
        const offset=(horizontal?c.box[3]:c.box[2])*.3;
        const xs=path.map(p=>p[0]),ys=path.map(p=>p[1]);
        const minX=Math.min(...xs)-50*unit,maxX=Math.max(...xs)+50*unit,minY=Math.min(...ys)-50*unit,maxY=Math.max(...ys)+50*unit;
        const candidates=Array.from({length:41},(_,i)=>i/40).flatMap(t=>[-1,1].map(sign=>
          [a[0]+(b[0]-a[0])*t+(horizontal?0:sign*offset),a[1]+(b[1]-a[1])*t+(horizontal?sign*offset:0)] as Point))
          .filter(q=>q[0]>=minX && q[0]<=maxX && q[1]>=minY && q[1]<=maxY && inShape(q,c.box,c.planPoints));
        const clearance=(q:Point)=>Math.min(...path.map((v,i)=>{
          const u=path[Math.max(0,i-1)],dx=v[0]-u[0],dy=v[1]-u[1],d=dx*dx+dy*dy;
          const t=d?Math.max(0,Math.min(1,((q[0]-u[0])*dx+(q[1]-u[1])*dy)/d)):0;
          return Math.hypot(q[0]-u[0]-t*dx,q[1]-u[1]-t*dy);
        }));
        if (candidates.length) p=candidates.sort((a,b)=>clearance(b)-clearance(a))[0];
      }
      texts.push(`<g data-corridor-label="${escapeXml(key)}">${rotateText(label(p,item.label,13*unit,"#aabccd"),p,item.angle)}</g>`);
      continue;
    }
    const room=[...floor.rooms,...floor.facilities].find(r=>inShape(item.point,r.box,r.planPoints));
    const width=room?textSpan(room.box,room.planPoints,item.angle)[0]:Infinity;
    const size=Math.min((item.secondary?14:13)*unit,width/(item.label.length*.62));
    texts.push(rotateText(label(item.point,item.label,size,"#aabccd"),item.point,item.angle));
  }
  if (debug && graph) {
    const nodes = new Map(graph.nodes.map(n => [n.id, n]));
    for (const e of graph.edges) {
      const a = nodes.get(e.from), b = nodes.get(e.to);
      if (a?.floor === floor.id && b?.floor === floor.id) parts.push(line(a.point, b.point, `stroke="${e.confirmed?"#60a5fa":"#f87171"}" stroke-width="2" opacity=".85"`));
    }
    for (const n of graph.nodes.filter(n => n.floor === floor.id)) {
      const color = n.type === "junction" ? "#38bdf8" : n.type === "door" ? "#f472b6" : n.type === "stair" || n.type === "lift" ? "#fbbf24" : "#4ade80";
      parts.push(`<circle cx="${n.point[0]}" cy="${n.point[1]}" r="3" fill="${color}" stroke="#101820" stroke-width="1"/>`);
    }
  }
  return parts.join("") + floorMarkMarkup(floor) + `<g data-map-labels="" pointer-events="none">${texts.join("")}</g></svg>`;
}
