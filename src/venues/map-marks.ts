import entrances from "./data/plan-entrances.json" with { type:"json" };
import stairDirections from "./data/plan-stair-directions.json" with { type:"json" };
import type { Floor, Point } from "./types.ts";
import { roomTextLayout } from "./map-presentation.ts";
import type { Box } from "./types.ts";
import { navigationStyle as nav } from "./navigation-style.ts";

const entryMarks=entrances as Record<string,{label:string;point:number[]}[]>;
const stairMarks=stairDirections as Record<string,{label:string;point:number[];stair:string}[]>;
const escapeLabel=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]!);
export function floorMarkMarkup(floor:Floor):string {
  const unit=Math.max(1,floor.viewBox[2]/1200), out:string[]=[];
  const marks=[...(floor.level===0 ? entryMarks[floor.id] ?? [] : []),...floor.entries.filter(e=>e.showOnMap)];
  for (const mark of marks) {
    const [x,y]=mark.point, s=12*unit, label=escapeLabel(mark.label);
    out.push(`<g transform="translate(${x} ${y})" pointer-events="none" aria-label="${label}"><path d="M${-s*.7} ${s*.7} V${-s*.8} H${s*.35} V${s*.7}" fill="#123735" stroke="#5ee0ce" stroke-width="${unit*1.5}"/><path d="M${-s} 0 H${s*.7} M${s*.25} ${-s*.45} L${s*.7} 0 ${s*.25} ${s*.45}" fill="none" stroke="#5ee0ce" stroke-width="${unit*1.5}" stroke-linecap="round"/><text x="${s*1.1}" y="${s*.35}" font-size="${11*unit}" fill="#8de9dc" stroke="#14202b" stroke-width="${3*unit}" paint-order="stroke">${label}</text></g>`);
  }
  for (const m of stairMarks[floor.id] ?? []) {
    const [x,y]=m.point, s=7*unit, sign=m.label==="UP"?-1:1;
    out.push(`<g pointer-events="none"><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="${10*unit}" fill="#ffe08a" stroke="#14202b" stroke-width="${3*unit}" paint-order="stroke">${m.label}</text><path d="M${x+s*1.7} ${y-sign*s*.6} v${sign*s*1.2} m${-s*.4} ${-sign*s*.4} l${s*.4} ${sign*s*.4} ${s*.4} ${-sign*s*.4}" fill="none" stroke="#ffe08a" stroke-width="${unit*1.2}"/></g>`);
  }
  return out.join("");
}

const overlaps=([x,y,w,h]:Box,[a,b,c,d]:Box)=>x<a+c && x+w>a && y<b+d && y+h>b;
export interface CampusRouteMark { point:Point; label:string; start:boolean }
export function campusRouteMarkMarkup(marks:CampusRouteMark[], u:number, view:Box, route:Point[]):string {
  const out:string[]=[], occupied:Box[]=marks.map(({point:[x,y]})=>[x-9*u,y-9*u,18*u,18*u]);
  const routeSamples:Box[]=[];
  for (let i=1;i<route.length;i++) for (let j=0;j<=12;j++) {
    const a=route[i-1],b=route[i],x=a[0]+(b[0]-a[0])*j/12,y=a[1]+(b[1]-a[1])*j/12;
    routeSamples.push([x-4*u,y-4*u,8*u,8*u]);
  }
  for (const {point:[x,y],label,start} of marks) {
    const w=(label.length*7+18)*u,h=24*u, gap=13*u;
    const preferred:Box[]=start ? [[x-w-gap,y-h-gap/2,w,h],[x+gap,y+gap/2,w,h]] :
      [[x+gap,y+gap/2,w,h],[x-w-gap,y-h-gap/2,w,h]];
    preferred.push([x-w-gap,y+gap/2,w,h],[x+gap,y-h-gap/2,w,h]);
    const candidates=preferred.map(([a,b,c,d]):Box=>[
      Math.max(view[0]+3*u,Math.min(a,view[0]+view[2]-c-3*u)),
      Math.max(view[1]+3*u,Math.min(b,view[1]+view[3]-d-3*u)),c,d]);
    const score=(box:Box)=>occupied.filter(b=>overlaps(box,b)).length*10+routeSamples.filter(b=>overlaps(box,b)).length;
    const box=candidates.sort((a,b)=>score(a)-score(b))[0], [a,b,c,d]=box;
    occupied.push(box);
    const tx=Math.max(a,Math.min(x,a+c)),ty=Math.max(b,Math.min(y,b+d));
    out.push(`<g pointer-events="none" aria-label="${escapeLabel(label)}"><path d="M${x} ${y} L${tx} ${ty}" stroke="${nav.labelBorder}" stroke-width="${1.5*u}"/><rect x="${a}" y="${b}" width="${c}" height="${d}" rx="${5*u}" fill="${nav.labelBackground}" stroke="${nav.labelBorder}" stroke-width="${u}"/><text x="${a+c/2}" y="${b+d/2}" text-anchor="middle" dominant-baseline="middle" font-size="${12.5*u}" fill="${nav.text}">${escapeLabel(label)}</text></g>`);
  }
  for (const {point:[x,y],start} of marks) {
    out.push(`<g pointer-events="none" transform="translate(${x} ${y}) scale(${u})"><path d="M0 -8 L8 0 0 8 -8 0Z" fill="${start?nav.route:nav.labelBackground}" stroke="${nav.outline}" stroke-width="3" stroke-linejoin="round"/><path d="M0 -5 L5 0 0 5 -5 0Z" fill="${start?nav.arrow:nav.route}"/></g>`);
  }
  return out.join("");
}
export function routeMarkMarkup(input:Point[], unitsPerPixel:number, floorChange?:"up"|"down", destination=true, floor?:Floor, showStart=true):string {
  const points=[...input];
  if (!points.length) return "";
  const u=unitsPerPixel, out:string[]=[];
  const labels=floor ? [...floor.rooms,...floor.toilets,...floor.facilities].flatMap(r=>roomTextLayout(r,floor).boxes) : [];
  if (destination && !floorChange && points.length>1) {
    const a=points[points.length-2],b=points[points.length-1];
    for (const t of [1,.75,.5,.25,0]) {
      const p:Point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      if (!labels.some(box=>overlaps([p[0]-14*u,p[1]-35*u,28*u,35*u],box))) {points[points.length-1]=p;break;}
    }
  }
  const first=points[0],last=points[points.length-1];
  if (points.length>1) {
    const p=points.map(v=>v.join(",")).join(" ");
    const attrs='fill="none" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"';
    out.push(`<polyline points="${p}" ${attrs} stroke="${nav.outline}" stroke-width="10"/><polyline points="${p}" ${attrs} stroke="${nav.route}" stroke-width="5.5"/>`);
    let next=40*u;
    for (let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
      if (!len) continue;
      while (next<len) {
        const x=a[0]+dx*next/len,y=a[1]+dy*next/len,angle=Math.atan2(dy,dx)*180/Math.PI;
        out.push(`<path d="M${-3*u} ${-4*u} L${2*u} 0 ${-3*u} ${4*u}" transform="translate(${x} ${y}) rotate(${angle})" fill="none" stroke="${nav.arrow}" stroke-width="${1.8*u}" stroke-linecap="round" stroke-linejoin="round"/>`);
        next+=40*u;
      }
      next-=len;
    }
  }
  if (floorChange) {
    const sign=floorChange==="up"?-1:1;
    const x=last[0]+15*u;
    out.push(`<path d="M${last[0]} ${last[1]} H${x} v${sign*30*u}" stroke="#f5b301" stroke-width="${2*u}" stroke-dasharray="${4*u} ${3*u}" fill="none"/><path d="M${x-5*u} ${last[1]+sign*24*u} l${5*u} ${sign*6*u} ${5*u} ${-sign*6*u}" stroke="#f5b301" stroke-width="${2*u}" fill="none"/>`);
  } else if (destination && points.length>1) {
    out.push(`<g transform="translate(${last[0]} ${last[1]}) scale(${u})"><path d="M0 0 C-3 -5 -13 -12 -13 -21 A13 13 0 1 1 13 -21 C13 -12 3 -5 0 0Z" fill="${nav.route}" stroke="white" stroke-width="2"/><circle cx="0" cy="-21" r="4.5" fill="${nav.arrow}"/></g>`);
  }
  if (points.length>1 && showStart) {
    const obstacles=[...labels,...(floor?.stairs.map(s=>s.box) ?? [])];
    const tags:Box[]=[[first[0]+16*u,first[1]-32*u,76*u,19*u],[first[0]-92*u,first[1]-32*u,76*u,19*u],
      [first[0]+16*u,first[1]+14*u,76*u,19*u],[first[0]-92*u,first[1]+14*u,76*u,19*u]];
    const [x,y,w,h]=tags.sort((a,b)=>obstacles.filter(o=>overlaps(a,o)).length-obstacles.filter(o=>overlaps(b,o)).length)[0];
    out.push(`<circle cx="${first[0]}" cy="${first[1]}" r="${9*u}" fill="${nav.route}" stroke="white" stroke-width="${2*u}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${4*u}" fill="${nav.labelBackground}" stroke="${nav.labelBorder}" stroke-width="${u}"/><text x="${x+w/2}" y="${y+h/2}" text-anchor="middle" dominant-baseline="middle" font-size="${11*u}" fill="${nav.text}">You are here</text>`);
  }
  return out.join("");
}
