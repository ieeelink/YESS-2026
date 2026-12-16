import { renderCampus } from "./render-campus.ts";
import { renderFloor, roomHighlightMarkup, washroomStyles } from "./render-floor.ts";
import type { Box, Campus, Floor, Graph, Point, Venue, WashroomKind } from "./types.ts";
import type { RouteMap } from "./routing/route.ts";
import { activeCampusEntries, floorRoutePoints } from "./map-presentation.ts";
import { campusRouteMarkMarkup, routeMarkMarkup, type CampusRouteMark } from "./map-marks.ts";

const ns = "http://www.w3.org/2000/svg";
let sequence = 0;
function element(name: string, attrs: Record<string, string | number>) {
  const el = document.createElementNS(ns, name);
  for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,String(value));
  return el;
}
export function createMapView(viewport: HTMLElement, onRoom?: (id: string) => void) {
  const prefix = "venue-map-" + (++sequence) + "-";
  let svg: SVGSVGElement | null = null, view: Box = [0,0,1000,600], initial: Box = view;
  let drag: { x: number; y: number; view: Box; room?: string; moved: boolean } | undefined;
  let lastAspect=0, lastWidth=0, maxWidth=2000, adjusted=false;
  let frameForAspect:((aspect:number)=>Box)|undefined, frameBounds:Box|undefined;
  let legend: HTMLElement | undefined;
  let warning:HTMLElement|undefined;
  let overlay: SVGGElement | null=null, displayPoints:Point[]|undefined, displayRoute:RouteMap|undefined;
  let entryOverlay:SVGGElement|null=null, campusMarks:CampusRouteMark[]=[];
  let displayPlan:Floor|undefined;
  let displayDestination=false;
  const apply = () => {
    if (!svg) return;
    svg.setAttribute("viewBox",view.join(" "));
    if (overlay && displayRoute) {
      const units=view[2]/Math.max(1,viewport.clientWidth);
      overlay.innerHTML=routeMarkMarkup(displayPoints ?? [],units,displayRoute.floorChange?.direction,displayDestination,displayPlan,
        !campusMarks.some(m=>m.start));
      if (entryOverlay) entryOverlay.innerHTML=campusRouteMarkMarkup(campusMarks,units,view,displayPoints ?? []);
    }
  };
  const aspect = () => viewport.clientWidth && viewport.clientHeight ? viewport.clientWidth/viewport.clientHeight :
    viewport.classList.contains("is-campus") ? 1.65 : 2.7;
  const resize=new ResizeObserver(()=>{
    if (!svg || !viewport.clientWidth || !viewport.clientHeight) return;
    const next=aspect();
    if (!lastAspect || (Math.abs(next-lastAspect)<.001 && lastWidth===viewport.clientWidth)) return;
    if (frameForAspect && frameBounds) {
      const nextInitial=frameForAspect(next);
      maxWidth=Math.max(frameBounds[2],frameBounds[3]*next,nextInitial[2])*1.5;
      if (adjusted) {
        const cx=view[0]+view[2]/2,cy=view[1]+view[3]/2;
        const width=Math.max(80,Math.min(maxWidth,nextInitial[2]*view[2]/initial[2])),height=width/next;
        view=[cx-width/2,cy-height/2,width,height];
      } else view=[...nextInitial];
      initial=nextInitial;
    }
    lastAspect=next;lastWidth=viewport.clientWidth;apply();
  });
  resize.observe(viewport);
  const zoom = (factor: number, anchor: Point = [view[0]+view[2]/2,view[1]+view[3]/2]) => {
    adjusted=true;
    const width=Math.max(80,Math.min(maxWidth,view[2]*factor)), scale=width/view[2];
    view=[anchor[0]-(anchor[0]-view[0])*scale,anchor[1]-(anchor[1]-view[1])*scale,width,view[3]*scale]; apply();
  };
  const position = (x: number,y: number): Point => {
    const r=viewport.getBoundingClientRect();
    return [view[0]+(x-r.left)/Math.max(1,r.width)*view[2],view[1]+(y-r.top)/Math.max(1,r.height)*view[3]];
  };
  const roomAt = (target: EventTarget | null) => target instanceof Element ? target.closest<SVGGElement>("[data-room]")?.dataset.room : undefined;
  viewport.addEventListener("pointerdown",e=>{
    if (e.button !== 0) return;
    drag={x:e.clientX,y:e.clientY,view:[...view],room:roomAt(e.target),moved:false};
    viewport.setPointerCapture(e.pointerId);
  });
  viewport.addEventListener("pointermove",e=>{
    if (!drag) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if (Math.hypot(dx,dy)>6) drag.moved=true;
    if (!drag.moved) return;
    adjusted=true;
    view=[drag.view[0]-dx*drag.view[2]/Math.max(1,viewport.clientWidth),
      drag.view[1]-dy*drag.view[3]/Math.max(1,viewport.clientHeight),drag.view[2],drag.view[3]]; apply();
  });
  viewport.addEventListener("pointerup",()=>{
    const selected=drag && !drag.moved ? drag.room : undefined;
    drag=undefined;
    if (selected) onRoom?.(selected);
  });
  for (const event of ["pointercancel","lostpointercapture"]) viewport.addEventListener(event,()=>{drag=undefined;});
  viewport.addEventListener("wheel",e=>{
    if (!e.ctrlKey) return;
    e.preventDefault(); zoom(e.deltaY>0?1.2:.83,position(e.clientX,e.clientY));
  },{passive:false});
  viewport.addEventListener("keydown",e=>{
    const room=roomAt(e.target);
    if (room && (e.key==="Enter" || e.key===" ")) { e.preventDefault(); onRoom?.(room); return; }
    if (["+","=","-"].includes(e.key)) { e.preventDefault(); zoom(e.key==="-"?1.25:.8); }
    const d: Record<string,Point>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if (d[e.key]) { e.preventDefault();adjusted=true; const [x,y]=d[e.key]; view=[view[0]+x*view[2]*.15,view[1]+y*view[3]*.15,view[2],view[3]]; apply(); }
  });
  function show(campus: Campus, graph: Graph, floor?: Floor, venue?: Venue, route?: RouteMap, debug=false, highlights: string[]=[], eventIds:ReadonlySet<string>=new Set()) {
    const bounds=floor?.viewBox ?? campus.viewBox;
    viewport.classList.toggle("is-campus",!floor);
    const markup=floor ? renderFloor(floor,graph,debug,{eventIds,route}) : renderCampus(campus,graph,debug,route?.polyline);
    viewport.innerHTML=markup.replace(/id="(grid|stairs|campus-grid|event-[\w-]+|stair-clip-[\w-]+)"/g,(_,id:string)=>'id="'+prefix+id+'"')
      .replace(/url\(#(grid|stairs|campus-grid|event-[\w-]+|stair-clip-[\w-]+)\)/g,(_,id:string)=>"url(#"+prefix+id+")");
    svg=viewport.querySelector("svg");
    if (!svg) return;
    overlay=null;entryOverlay=null;campusMarks=[];displayRoute=route;displayPlan=floor;
    legend?.remove();warning?.remove();
    const kinds=[...new Set(floor?.toilets.map(r=>r.washroomKind).filter((k):k is WashroomKind=>Boolean(k)) ?? [])];
    if (kinds.length) {
      legend=document.createElement("div"); legend.className="venue-washroom-legend";
      legend.setAttribute("aria-label","Washroom legend");
      for (const kind of kinds) {
        const item=document.createElement("span"), icon=document.createElement("i");
        icon.style.backgroundColor=washroomStyles[kind].color;
        item.append(icon,document.createTextNode(washroomStyles[kind].label)); legend.append(item);
      }
      viewport.after(legend);
    }
    svg.setAttribute("preserveAspectRatio","none");
    if (onRoom) for (const group of svg.querySelectorAll<SVGGElement>("[data-room]")) {
      const label=graph.nodes.find(n=>n.id===group.dataset.room)?.label ?? "Room";
      group.setAttribute("tabindex","0"); group.setAttribute("role","button"); group.setAttribute("aria-label",label);
      if (eventIds.has(group.dataset.room!)) {
        const title=element("title",{});title.textContent="Events here";group.append(title);
      }
    }
    const selected=new Set([...highlights,...(venue?[venue.id]:[])]);
    const labelSelected=new Set(selected);
    if (route) {labelSelected.add(route.startMarker.id);labelSelected.add(route.endMarker.id);}
    for (const g of svg.querySelectorAll<SVGGElement>("[data-label-room]"))
      if (labelSelected.has(g.dataset.labelRoom!)) g.classList.add("venue-room-label-active");
    if (floor) for (const room of floor.rooms) if (selected.has(room.id) && room.sharedWith) selected.add(room.sharedWith);
    if (floor) for (const room of [...floor.rooms,...floor.toilets,...floor.facilities]) if (selected.has(room.id) && !room.sharedWith && !room.labelOnly) {
      const labels=svg.querySelector("[data-map-labels]");
      if (labels) labels.insertAdjacentHTML("beforebegin",roomHighlightMarkup(room));
    }
    if (route) {
      const labels=svg.querySelector("[data-map-labels]");
      const insert=(markup:string)=>labels ? labels.insertAdjacentHTML("beforebegin",markup) : svg!.insertAdjacentHTML("beforeend",markup);
      if (floor) for (const room of [...floor.rooms,...floor.toilets,...floor.facilities]) {
        if (room.id===route.startMarker.id && !room.sharedWith) insert(roomHighlightMarkup(room,true));
        if (!route.floorChange && room.id===route.endMarker.id && !room.sharedWith) insert(roomHighlightMarkup(room,false,true));
      }
      if (floor && route.floorChange) {
        for (const stair of svg.querySelectorAll<SVGGElement>("[data-stair]")) {
          const landing=[...floor.stairs,...floor.lifts].find(s=>s.id===stair.dataset.stair);
          if (landing && floor.block+":"+(landing.id.includes(":lift:")?"lift":"stair")+":"+landing.shaft===route.floorChange.viaStairId)
            stair.classList.add("venue-stair-active");
          else {
            stair.setAttribute("opacity",".5");
            for (const l of svg.querySelectorAll<SVGGElement>("[data-stair-label]")) if (l.dataset.stairLabel===stair.dataset.stair) l.setAttribute("opacity",".5");
          }
        }
      }
      displayPoints=floor ? floorRoutePoints(floor,route) : route.polyline;
      if (floor && !displayPoints) {
        warning=document.createElement("p");warning.className="venue-map-warning";warning.setAttribute("role","status");
        warning.textContent="This route cannot be drawn safely on the mapped floor yet.";viewport.after(warning);
      }
      displayDestination=!route.floorChange && (floor ? [...floor.rooms,...floor.toilets,...floor.facilities].some(r=>r.id===route.endMarker.id) : false);
      overlay=element("g",{"data-route-overlay":"","pointer-events":"none"}) as SVGGElement;
      if (labels) labels.before(overlay); else svg.append(overlay);
      if (!floor) {
        for (const id of activeCampusEntries(graph,route)) {
          const entry=campus.entries.find(e=>e.id===id)!;
          const start=id===route.startMarker.id;
          campusMarks.push({point:entry.point,label:(start?"Exit ":"Enter ")+entry.block+" Block",start});
        }
        entryOverlay=element("g",{"data-campus-route-marks":"","pointer-events":"none"}) as SVGGElement;
        svg.append(entryOverlay);
      }
    } else if (venue && !floor) {
      const n=graph.nodes.find(n=>n.id===venue.nodeId);
      if (n) svg.append(element("circle",{cx:n.point[0],cy:n.point[1],r:8,fill:"#4ade80",stroke:"white","stroke-width":2}));
    }
    let center: Point=[bounds[0]+bounds[2]/2,bounds[1]+bounds[3]/2];
    let focus:Box=[...bounds];
    if (route?.polyline.length) {
      const visible=displayPoints?.length ? displayPoints : route.polyline;
      const xs=visible.map(p=>p[0]),ys=visible.map(p=>p[1]);
      if (floor) for (const room of [...floor.rooms,...floor.toilets,...floor.facilities])
        if (room.id===route.startMarker.id || room.id===route.endMarker.id) {
          const [x,y,w,h]=room.box;xs.push(x,x+w);ys.push(y,y+h);
        }
      if (floor && route.floorChange) for (const stair of [...floor.stairs,...floor.lifts]) {
        const key=floor.block+":"+(stair.id.includes(":lift:")?"lift":"stair")+":"+stair.shaft;
        if (key===route.floorChange.viaStairId) {const [x,y,w,h]=stair.box;xs.push(x,x+w);ys.push(y,y+h);}
      }
      const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
      const pad=floor ? Math.max(200, bounds[2]*.04) : 45;
      center=[(minX+maxX)/2,(minY+maxY)/2];
      focus=[center[0]-(maxX-minX+pad)/2,center[1]-(maxY-minY+pad)/2,maxX-minX+pad,maxY-minY+pad];
    }
    frameBounds=focus;
    frameForAspect=(ratio:number):Box=>{
      let c:Point=[...center],width=Math.max(focus[2],focus[3]*ratio);
      if (route?.polyline.length) width=Math.max(floor ? 500 : viewport.clientWidth<650 ? 300 : 440,width);
      else if (floor && viewport.clientWidth && viewport.clientWidth<650) {
        const n=venue ? graph.nodes.find(n=>n.id===venue.nodeId) : undefined;
        if (n) c=n.point;
        width=Math.min(width,Math.max(320,viewport.clientWidth*1.4));
      }
      const height=width/ratio;
      return [c[0]-width/2,c[1]-height/2,width,height];
    };
    adjusted=false;lastAspect=aspect();lastWidth=viewport.clientWidth;
    view=frameForAspect(lastAspect);initial=[...view];
    maxWidth=Math.max(bounds[2],bounds[3]*lastAspect,view[2])*1.5;
    apply();
  }
  return {show,zoom,reset:()=>{adjusted=false;view=[...initial];apply();}};
}
