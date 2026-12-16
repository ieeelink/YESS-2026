import "../styles/base.css";
import "../styles/events.css";
import "./venues.css";
import { initSpaNavigation } from "../spa-navigation";
import { campus, floors, graph } from "./data.ts";
import { createMapView } from "./map-view.ts";
import { findRoute, type RouteResult, type RouteMap } from "./routing/route.ts";
import { normalizeSearch } from "./search.ts";
import programJson from "../data/events.generated.json";
import { parseTimeSlot } from "./time.ts";
import type { ProgramEvent } from "./event-types.ts";
import type { FacilityFilter, Floor, Venue } from "./types.ts";
import { matchesFacility, nearestFacility } from "./facilities.ts";

const order = ["A","B","C","D","E","F","G","H","K"];
const venueLabel = (v: Venue) => v.block === "Campus" ? v.label : v.label + " · " + v.block + " Block";
const hasPlan = (f: Floor) => f.hasPlan !== false && f.rooms.length + f.toilets.length + f.facilities.length > 0;

export function mountVenuesPage() {
  const page=document.querySelector<HTMLElement>("[data-venues-page]");
  if (!page || page.dataset.mounted) return;
  page.dataset.mounted="true"; initSpaNavigation();
  const $ = <T extends Element = HTMLElement>(selector: string) => page.querySelector<T>(selector)!;
  const startInput=$<HTMLInputElement>("#venueStart"), destInput=$<HTMLInputElement>("#venueDestination");
  const stepFree=$<HTMLInputElement>("[data-stepfree]");
  const nodeById=new Map(graph.nodes.map(n=>[n.id,n])), venueById=new Map(graph.venues.map(v=>[v.id,v]));
  const floorById=new Map(floors.map(f=>[f.id,f]));
  const blockNames=new Map(campus.blocks.map(b=>[b.id,b.name]));
  const program=programJson as ProgramEvent[];
  const params=new URLSearchParams(location.search), debug=params.get("debug")==="1";
  const selectable=new Set([...graph.venues.map(v=>v.id),...campus.landmarks.map(n=>n.id),
    ...campus.entries.map(e=>e.id)]);
  let from=nodeById.has(params.get("from") ?? "") ? params.get("from")! : "";
  let to=selectable.has(params.get("to") ?? "") ? params.get("to")! : "";
  let locked=Boolean(to);
  let active=Boolean(from && to), step=Math.max(0,Number(params.get("step") || 1)-1);
  let result: RouteResult | undefined, routeKey="", mode: "inside"|"campus"="campus", facilityView: FacilityFilter | undefined;
  let mapPart=0, mapPartKey="";
  const sorted=[...graph.venues].sort((a,b)=>order.indexOf(a.block)-order.indexOf(b.block) ||
    (floorById.get(a.floor)?.level ?? 0)-(floorById.get(b.floor)?.level ?? 0) || a.label.localeCompare(b.label));
  const special=new Map<string,string>([["campus:gate","MBCET Main Gate"],["F-registration","Registration Desk · F Block"],
    ["F-100","Main Auditorium entrance · F-100"],["F-001","Canteen · F-001"],["campus:C:entry","Library · C Block"],
    ["campus:oat","Basketball court / OAT"]]);
  const eventVenues=new Set(program.flatMap(e=>e.venues.flatMap(v=>v.venueId ? [v.venueId] : [])));
  const nodeLabel = (id: string) => special.get(id) ?? (venueById.has(id) ? venueLabel(venueById.get(id)!) : nodeById.get(id)?.label ?? "");
  const floorLabel = (id: string) => floorById.get(id)?.label ?? id;
  const mapFloor = (ref: RouteMap["mapRef"]) => ref === "campus" ? undefined : floors.find(f=>f.block===ref.block && f.level===ref.floor);
  startInput.value=nodeLabel(from); destInput.value=nodeLabel(to);

  const blockSelect=$<HTMLSelectElement>("[data-view-block]"), floorSelect=$<HTMLSelectElement>("[data-view-floor]");
  let viewFloor: Floor | undefined, viewRoom="";
  const viewer=createMapView($("[data-view-map]"),id=>{viewRoom=id;drawViewer();});
  const routeMap=createMapView($("[data-viewport]"),id=>showMapEvents(id));
  const fallbackMap=createMapView($("[data-fallback-map]"));
  const fill = (select: HTMLSelectElement, values: [string,string][]) => {
    select.replaceChildren(...values.map(([v,l])=>new Option(l,v)));
  };
  const plans = (block: string) => floors.filter(f=>f.block===block && hasPlan(f));
  fill(blockSelect,order.filter(b=>plans(b).length).map(b=>[b,b+" · "+blockNames.get(b)]));
  function selectFloor(block: string, level?: number) {
    const available=plans(block);
    if (!available.length) return;
    blockSelect.value=block;
    fill(floorSelect,available.map(f=>[String(f.level),f.label]));
    viewFloor=available.find(f=>f.level===level) ?? available[0];
    floorSelect.value=String(viewFloor.level);
  }
  function updateUrl() {
    const url=new URL(location.href);
    const values: [string,string][]=[["from",from],["to",to],["step",active && result?.status==="ok" ? String(step+1) : ""],
      ["block",viewFloor?.block ?? ""],["floor",viewFloor ? String(viewFloor.level) : ""]];
    for (const [key,value] of values) if (value) url.searchParams.set(key,value); else url.searchParams.delete(key);
    history.replaceState(history.state,"",url);
  }
  function eventList(id: string) {
    return program.filter(e=>e.venues.some(v=>v.venueId===id))
      .sort((a,b)=>(parseTimeSlot(a.timeSlot).start ?? Infinity)-(parseTimeSlot(b.timeSlot).start ?? Infinity));
  }
  function showMapEvents(id:string) {
    const card=$("[data-route-panel] .venue-map-card");
    card.querySelector("[data-map-event-details]")?.remove();
    const events=eventList(id);
    if (!events.length) return;
    const details=document.createElement("aside");details.dataset.mapEventDetails="";details.className="venue-room-card";
    const title=document.createElement("h4");title.textContent="Events here · "+id;details.append(title);
    const list=document.createElement("ul");
    for (const event of events) {const item=document.createElement("li");item.textContent=event.name+" · "+(event.timeSlot || "Time to be announced");list.append(item);}
    details.append(list);
    const close=document.createElement("button");close.type="button";close.className="btn";close.textContent="Close";close.onclick=()=>details.remove();details.append(close);card.append(details);
  }
  function drawViewer() {
    if (!viewFloor) return;
    const venue=venueById.get(viewRoom);
    viewer.show(campus,graph,viewFloor,venue,undefined,debug,[],eventVenues);
    $("[data-view-title]").textContent=viewFloor.block+" Block · "+viewFloor.label;
    const card=$("[data-view-card]"); card.replaceChildren();
    if (!venue || venue.floor!==viewFloor.id) {
      const p=document.createElement("p"); p.textContent="Select a room to see its details."; card.append(p); return;
    }
    const title=document.createElement("h3"); title.textContent=venueLabel(venue); card.append(title);
    if (venue.hallName) { const p=document.createElement("p"); p.textContent=venue.hallName; card.append(p); }
    const events=eventList(venue.id), label=document.createElement("h4"); label.textContent="Events here"; card.append(label);
    if (events.length) {
      const list=document.createElement("ul");
      for (const event of events) { const li=document.createElement("li"); li.textContent=event.name+" · "+(event.timeSlot || "Time to be announced"); list.append(li); }
      card.append(list);
    } else { const p=document.createElement("p"); p.textContent="No events listed."; card.append(p); }
    const button=document.createElement("button"); button.type="button"; button.className="btn"; button.textContent="Get directions here";
    button.addEventListener("click",()=>{
      choose(venue.id,false);
      $("[data-directions-section]").scrollIntoView({block:"start",behavior:"smooth"});
      if (!from) startInput.focus({preventScroll:true});
    }); card.append(button);
  }
  const initialVenue=venueById.get(to), destinationFloor=initialVenue ? floorById.get(initialVenue.floor) : undefined;
  if (destinationFloor && !from && hasPlan(destinationFloor)) {
    selectFloor(destinationFloor.block,destinationFloor.level); viewRoom=initialVenue!.id;
  } else {
    const block=params.get("block") ?? "A", level=params.has("floor") ? Number(params.get("floor")) : undefined;
    selectFloor(order.includes(block) && plans(block).length ? block : "A",level);
    if (destinationFloor?.id===viewFloor?.id) viewRoom=initialVenue?.id ?? "";
  }
  blockSelect.addEventListener("change",()=>{selectFloor(blockSelect.value);viewRoom="";drawViewer();updateUrl();});
  floorSelect.addEventListener("change",()=>{selectFloor(blockSelect.value,Number(floorSelect.value));viewRoom="";drawViewer();updateUrl();});
  for (const button of page.querySelectorAll<HTMLButtonElement>("[data-view-zoom]")) button.addEventListener("click",()=>{
    if (button.dataset.viewZoom==="reset") viewer.reset(); else viewer.zoom(button.dataset.viewZoom==="in" ? .8 : 1.25);
  });

  const matchVenue = (v: Venue, query: string) => {
    const q=normalizeSearch(query);
    return !q || [v.id,v.label,v.hallName ?? "",...v.searchAliases,v.block+" Block",blockNames.get(v.block) ?? ""]
      .some(s=>normalizeSearch(s).includes(q));
  };
  const matchNode = (id: string, query: string) => {
    const q=normalizeSearch(query), landmark=campus.landmarks.find(n=>n.id===id), venue=venueById.get(id);
    return !q || (venue ? matchVenue(venue,query) : [id,nodeLabel(id),...(landmark?.aliases ?? [])].some(s=>normalizeSearch(s).includes(q))) ||
      normalizeSearch(nodeLabel(id)).includes(q);
  };
  interface OptionItem { id: string; label: string; detail?: string }
  function groups(query: string, outside: boolean, isStart: boolean): { label: string; items: OptionItem[] }[] {
    const out: {label:string;items:OptionItem[]}[]=[];
    if (!isStart) {
      const events=sorted.filter(v=>eventVenues.has(v.id) && matchVenue(v,query))
        .map(v=>({id:v.id,label:venueLabel(v),detail:v.hallName}));
      if (events.length) out.push({label:"Event venues",items:events});
    }
    const keys=[...special.keys()].filter(id=>nodeById.has(id) && (!outside || !nodeById.get(id)?.floor) &&
      (isStart || !venueById.has(id)) && matchNode(id,query));
    if (keys.length) out.push({label:"Key places",items:keys.map(id=>({id,label:nodeLabel(id)}))});
    const landmarks=campus.landmarks.filter(n=>!special.has(n.id) && !venueById.has(n.id) && matchNode(n.id,query));
    if (landmarks.length) out.push({label:"Campus landmarks",items:landmarks.map(n=>({id:n.id,label:n.label}))});
    for (const block of [...order,"Campus"].filter(b=>!outside || b==="Campus")) {
      const items=sorted.filter(v=>v.block===block && (!isStart || !special.has(v.id)) && matchVenue(v,query))
        .map(v=>({id:v.id,label:venueLabel(v),detail:v.hallName}));
      if (items.length) out.push({label:block==="Campus" ? "Campus facilities" : block+" Block",items});
    }
    return out;
  }
  function choose(id: string, isStart: boolean) {
    facilityView=undefined;
    if (isStart) {from=id;startInput.value=nodeLabel(id);}
    else {to=id;destInput.value=nodeLabel(id);locked=false;}
    active=false; step=0; mode="campus";
    if (!isStart) {
      const v=venueById.get(id), f=v ? floorById.get(v.floor) : undefined;
      if (f && hasPlan(f)) {selectFloor(f.block,f.level);viewRoom=id;drawViewer();}
    }
    draw(); updateUrl();
  }
  function picker(input: HTMLInputElement, list: HTMLElement, isStart: boolean) {
    let options: string[]=[], index=-1, outside=false;
    const close=()=>{list.hidden=true;input.setAttribute("aria-expanded","false");input.removeAttribute("aria-activedescendant");index=-1;};
    const mark=()=>{
      const buttons=[...list.querySelectorAll<HTMLButtonElement>("[role=option]")];
      buttons.forEach((b,i)=>b.setAttribute("aria-selected",String(i===index)));
      if (index>=0 && buttons[index]) {input.setAttribute("aria-activedescendant",buttons[index].id);buttons[index].scrollIntoView({block:"nearest"});}
    };
    const open=(query="")=>{
      list.replaceChildren(); options=[]; index=-1;
      for (const group of groups(query,outside,isStart)) {
        const heading=document.createElement("div"); heading.className="venue-option-heading";heading.textContent=group.label;
        heading.setAttribute("role","presentation");list.append(heading);
        for (const item of group.items) {
          const button=document.createElement("button");button.type="button";button.id=list.id+"-"+options.length;
          button.setAttribute("role","option");button.setAttribute("aria-selected","false");button.tabIndex=-1;
          const title=document.createElement("span");title.textContent=item.label;button.append(title);
          if (item.detail) {const detail=document.createElement("small");detail.textContent=item.detail;button.append(detail);}
          options.push(item.id);button.addEventListener("pointerdown",e=>e.preventDefault());
          button.addEventListener("click",()=>{choose(item.id,isStart);close();});list.append(button);
        }
      }
      if (!options.length) {const p=document.createElement("p");p.textContent="No matching locations";list.append(p);}
      list.hidden=false;input.setAttribute("aria-expanded","true");
    };
    input.addEventListener("focus",()=>{outside=false;open();});
    input.addEventListener("click",()=>{if(list.hidden) open(input.value===nodeLabel(isStart?from:to)?"":input.value);});
    input.addEventListener("input",()=>{
      if (isStart) from=""; else to="";
      active=false;step=0;facilityView=undefined;open(input.value);draw();updateUrl();
    });
    input.addEventListener("blur",()=>window.setTimeout(close,100));
    input.addEventListener("keydown",e=>{
      if (e.key==="Escape") {close();return;}
      if (e.key==="ArrowDown" || e.key==="ArrowUp") {
        e.preventDefault();if(list.hidden) open(input.value);if(!options.length)return;
        index=index<0 ? (e.key==="ArrowDown"?0:options.length-1) : (index+(e.key==="ArrowDown"?1:-1)+options.length)%options.length;mark();
      } else if (e.key==="Enter" && !list.hidden && options.length) {
        e.preventDefault();choose(options[index<0?0:index],isStart);close();
      }
    });
    return {close,openOutside:()=>{outside=true;input.value="";from="";active=false;input.focus();outside=true;open();draw();updateUrl();}};
  }
  const startPicker=picker(startInput,$("#startOptions"),true), destPicker=picker(destInput,$("#destinationOptions"),false);
  function draw() {
    destInput.readOnly=locked;
    $("[data-change]").hidden=!locked;
    const key=active && from && to ? JSON.stringify([from,to,stepFree.checked]) : "";
    if (key!==routeKey) {routeKey=key;result=key ? findRoute(graph,from,to,stepFree.checked) : undefined;}
    const route=result?.status==="ok" ? result : undefined;
    const summary=$("[data-summary]"), tabs=$("[data-legs]"), panel=$("[data-route-panel]"), fallback=$("[data-fallback]");
    summary.hidden=!route;tabs.hidden=!route;panel.hidden=!route;fallback.hidden=!result || Boolean(route);
    tabs.replaceChildren(); $("[data-status]").textContent="";
    if (!route) {
      if (result) {
        const v=venueById.get(to), f=v ? floorById.get(v.floor) : undefined;
        fallbackMap.show(campus,graph,f,v,undefined,debug,[],eventVenues);
      } else if (facilityView && !from) {
        const f=viewFloor;
        viewer.show(campus,graph,f,undefined,undefined,debug,graph.venues.filter(v=>v.floor===f?.id && matchesFacility(v,facilityView!)).map(v=>v.id));
        $("[data-status]").textContent="Facilities are highlighted on the selected floor.";
      }
      return;
    }
    step=Math.min(Math.max(0,Number.isFinite(step)?step:0),route.totalSteps-1);
    const current=route.steps[step];
    if (!current.inside) mode="campus";
    const partKey=routeKey+":"+step+":"+mode;
    if (mapPartKey!==partKey) {mapPartKey=partKey;mapPart=0;}
    const maps=mode==="inside" ? current.insideMaps : current.floorMaps;
    const selected=maps?.[mapPart] ?? (mode==="inside" && current.inside ? current.inside : current);
    $("[data-map-parts]").hidden=!maps || maps.length<2;
    $("[data-map-part-label]").textContent=maps ? "Floor map "+(mapPart+1)+" of "+maps.length : "";
    $<HTMLButtonElement>("[data-map-part-prev]").disabled=mapPart===0;
    $<HTMLButtonElement>("[data-map-part-next]").disabled=!maps || mapPart>=maps.length-1;
    const category=route.totalSteps===1 && route.category!=="same-floor" ? "Campus route" :
      route.category==="same-floor" ? "Same floor" : route.category==="same-block" ? "Same block, different floor" : "Different block";
    summary.textContent=route.totalSteps+" "+(route.totalSteps===1?"step":"steps")+" · "+category;
    for (const s of route.steps) {
      const b=document.createElement("button");b.type="button";b.textContent=String(s.index);
      b.setAttribute("aria-label","Step "+s.index);b.setAttribute("aria-pressed",String(s.index===step+1));
      b.addEventListener("click",()=>{step=s.index-1;mode="campus";draw();updateUrl();});tabs.append(b);
    }
    $("[data-step-title]").textContent=current.title;
    const toggle=$("[data-map-switch]");toggle.hidden=!current.inside;
    const insideButton=$<HTMLButtonElement>("[data-map-mode=inside]"), campusButton=$<HTMLButtonElement>("[data-map-mode=campus]");
    insideButton.textContent=current.inside ? "Inside "+(mapFloor(current.inside.mapRef)?.block ?? "block") : "Inside block";
    insideButton.setAttribute("aria-pressed",String(mode==="inside"));campusButton.setAttribute("aria-pressed",String(mode==="campus"));
    const floor=mapFloor(selected.mapRef);
    $("[data-map-title]").textContent=floor ? floor.block+" Block · "+floor.label : "Campus map";
    $("[data-route-panel]").querySelector("[data-map-event-details]")?.remove();
    routeMap.show(campus,graph,floor,undefined,selected,debug,[],eventVenues);
    const fc=$("[data-floor-change]");fc.hidden=!selected.floorChange;
    if (selected.floorChange) {
      const c=selected.floorChange;
      const title=document.createElement("strong"), instruction=document.createElement("div");
      title.textContent="USE HIGHLIGHTED "+(c.mode==="lift"?"LIFT":"STAIRCASE");
      instruction.textContent="Go "+c.direction+" to the "+floorLabel(c.to);fc.replaceChildren(title,instruction);
    }
    const steps=$("[data-steps]");steps.replaceChildren();
    const heading=document.createElement("h4");heading.textContent="Directions";steps.append(heading);
    const list=document.createElement("ol");
    for (const line of current.directions) {const li=document.createElement("li");li.textContent=line;list.append(li);}
    steps.append(list);
    $("[data-step-nav]").hidden=false;
    $<HTMLButtonElement>("[data-prev]").disabled=step===0;
    $<HTMLButtonElement>("[data-next]").hidden=step===route.totalSteps-1;
    $("[data-arrived]").hidden=step!==route.totalSteps-1;
  }
  $("[data-change]").addEventListener("click",()=>{locked=false;draw();destInput.focus();});
  $("[data-directions-form]").addEventListener("submit",e=>{
    e.preventDefault();startPicker.close();destPicker.close();
    if (!from || !to) {$("[data-status]").textContent="Choose a start point and destination from the lists.";return;}
    active=true;step=0;mode="campus";facilityView=undefined;draw();updateUrl();
  });
  stepFree.addEventListener("change",()=>{step=0;mode="campus";draw();updateUrl();});
  $("[data-prev]").addEventListener("click",()=>{step=Math.max(0,step-1);mode="campus";draw();updateUrl();});
  $("[data-next]").addEventListener("click",()=>{step++;mode="campus";draw();updateUrl();});
  for (const b of page.querySelectorAll<HTMLButtonElement>("[data-map-mode]")) b.addEventListener("click",()=>{
    mode=b.dataset.mapMode==="inside"?"inside":"campus";draw();
  });
  $("[data-map-part-prev]").addEventListener("click",()=>{mapPart=Math.max(0,mapPart-1);draw();});
  $("[data-map-part-next]").addEventListener("click",()=>{mapPart++;draw();});
  for (const b of page.querySelectorAll<HTMLButtonElement>("[data-zoom]")) b.addEventListener("click",()=>{
    if (b.dataset.zoom==="reset") routeMap.reset(); else routeMap.zoom(b.dataset.zoom==="in"?.8:1.25);
  });
  $("[data-fullscreen]").addEventListener("click",()=>{
    if (document.fullscreenElement) void document.exitFullscreen();
    else void $<HTMLElement>("[data-route-panel] .venue-map-card").requestFullscreen?.();
  });
  const lost=$<HTMLElement>("#lostPanel"), lostButton=$<HTMLButtonElement>("[data-lost]");
  const lb=$<HTMLSelectElement>("[data-lost-block]"), lf=$<HTMLSelectElement>("[data-lost-floor]"), lr=$<HTMLSelectElement>("[data-lost-room]");
  const use=$<HTMLButtonElement>("[data-lost-use]");
  const lostFill=(s:HTMLSelectElement,placeholder:string,values:[string,string][])=>{
    s.replaceChildren(new Option(placeholder,""),...values.map(([v,l])=>new Option(l,v)));s.disabled=!values.length;
  };
  lostFill(lb,"Choose block",order.filter(b=>plans(b).length).map(b=>[b,b+" · "+blockNames.get(b)]));
  lb.addEventListener("change",()=>{lostFill(lf,"Choose floor",plans(lb.value).map(f=>[f.id,f.label]));lostFill(lr,"Choose room",[]);use.disabled=true;});
  lf.addEventListener("change",()=>{lostFill(lr,"Choose room",sorted.filter(v=>v.floor===lf.value).map(v=>[v.id,venueLabel(v)]));use.disabled=true;});
  lr.addEventListener("change",()=>{use.disabled=!lr.value;});
  lostButton.addEventListener("click",()=>{lost.hidden=!lost.hidden;lostButton.setAttribute("aria-expanded",String(!lost.hidden));});
  const closeLost=()=>{lost.hidden=true;lostButton.setAttribute("aria-expanded","false");};
  use.addEventListener("click",()=>{if(lr.value){choose(lr.value,true);closeLost();}});
  $("[data-lost-outside]").addEventListener("click",()=>{closeLost();startPicker.openOutside();});
  for (const b of page.querySelectorAll<HTMLButtonElement>("[data-facility]")) b.addEventListener("click",()=>{
    const type=b.dataset.facility as FacilityFilter;
    const missing=type==="girls-washroom" ? "No Girls washroom is confirmed yet." :
      type==="boys-washroom" ? "No Boys washroom is confirmed yet." :
      type==="any-washroom" ? "No washroom is confirmed yet." : "No confirmed route to this facility is available.";
    if (!graph.venues.some(v=>matchesFacility(v,type))) {active=false;facilityView=undefined;draw();$("[data-status]").textContent=missing;return;}
    if (!from) {facilityView=type;active=false;draw();return;}
    const best=nearestFacility(graph,from,type,stepFree.checked);
    if (best) {choose(best.id,false);active=true;step=0;draw();updateUrl();}
    else $("[data-status]").textContent=type.endsWith("-washroom") ? missing : "No confirmed route to this facility is available.";
  });
  const menu=$<HTMLButtonElement>(".events-nav__menu"), panel=$(".events-menu");
  const closeMenu=()=>{panel.hidden=true;menu.setAttribute("aria-expanded","false");menu.setAttribute("aria-label","Open navigation");};
  menu.addEventListener("click",()=>{
    panel.hidden=!panel.hidden;
    menu.setAttribute("aria-expanded",String(!panel.hidden));
    menu.setAttribute("aria-label",panel.hidden ? "Open navigation" : "Close navigation");
  });
  panel.addEventListener("click",e=>{if (e.target instanceof Element && e.target.closest("a")) closeMenu();});
  page.addEventListener("keydown",e=>{if (e.key==="Escape" && !panel.hidden) {closeMenu();menu.focus();}});
  drawViewer();draw();
}
mountVenuesPage();
