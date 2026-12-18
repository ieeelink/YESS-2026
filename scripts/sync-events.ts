/**
 * Generated event data and reports are overwritten by this script.
 * The workbook and reports remain server-side files.
 */
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import XLSX from "xlsx";
import { buildGraph } from "../src/venues/graph.ts";
import { normalizeSearch } from "../src/venues/search.ts";
import { parseTimeSlot } from "../src/venues/time.ts";
import type { EventVenue, ProgramEvent } from "../src/venues/event-types.ts";
import { campus, floors } from "./load-venue-data.ts";
import { SYNC_CONFIG } from "./sync-config.ts";
import { parseScheduleTime } from "../src/schedule/time.ts";
import { parseScheduleSheet } from "./schedule-sync.ts";
import { applyScheduleTimes } from "./schedule-times.ts";

const graph=buildGraph(floors,campus);
const clean = (value: unknown) => String(value ?? "").replace(/\s+/g," ").trim();
const header = (value: unknown) => clean(value).toLowerCase();
const slug = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const aliasKey = (value: string) => clean(value).toLowerCase().replace(/[^a-z0-9]+/g," ").trim()
  .replace(/\bshanon\b/g,"shannon").replace(/\bsenetoos?\b/g,"senetos")
  .replace(/\bfaradey\b/g,"faraday").replace(/\baryabhatta\b/g,"aryabhata").replace(/\bvisveswaraya\b/g,"visvesvaraya");
const aliases: Record<string,string | string[] | null> = JSON.parse(
  readFileSync(resolve("src/venues/data/venue-aliases.json"),"utf8"));
const hasAlias=(key:string)=>Object.prototype.hasOwnProperty.call(aliases,key);
const venueById=new Map(graph.venues.map(v=>[v.id,v]));
const display=(id: string) => { const v=venueById.get(id)!; return v.block==="Campus" ? `${v.label} · Campus` : `${v.label} · ${v.block} Block`; };
const halls=new Map<string,string[]>();
for (const v of graph.venues) for (const name of [v.label,v.hallName,...v.searchAliases].filter((x): x is string=>Boolean(x))) {
  const key=aliasKey(name); if (!halls.has(key)) halls.set(key,[]);
  if (!halls.get(key)!.includes(v.id)) halls.get(key)!.push(v.id);
}

function splitVenues(raw: string): string[] {
  const parts: string[]=[]; let depth=0, current="";
  for (let i=0;i<raw.length;i++) {
    const c=raw[i]; if(c==="(") depth++; if(c===")") depth=Math.max(0,depth-1);
    const and=depth===0 && /^\s+and\s+/i.exec(raw.slice(i));
    if (depth===0 && (c==="&" || c==="," || c==="/" || and)) {
      if (clean(current)) parts.push(clean(current)); current="";
      if (and) i+=and[0].length-1;
    } else current+=c;
  }
  if (clean(current)) parts.push(clean(current));
  return parts;
}

export function parseVenue(raw: string): EventVenue {
  let text=clean(raw), note: string | undefined;
  const parenthetical=text.match(/\s*\(([^()]*)\)\s*$/);
  if (parenthetical && !/^[a-z]$/i.test(parenthetical[1])) {
    note=clean(parenthetical[1]); text=clean(text.slice(0,parenthetical.index));
  }
  text=text.replace(/\b[A-Z]\s*[- ]?block\b\s*/ig,"").trim();
  const key=aliasKey(text);
  const code=text.match(/^([a-z])\s*[- ]?\s*(\d{3})(?:\s*\(([a-z])\)|([a-z]\d*))?(?:\s+(.+))?$/i);
  if (code?.[5]) { note=note ? `${note} · ${code[5]}` : code[5]; text=clean(text.slice(0,-code[5].length)); }
  let matches: string[]=[];
  if (code) {
    const normalized=normalizeSearch(text);
    matches=graph.venues.filter(v=>normalizeSearch(v.label)===normalized || normalizeSearch(v.id)===normalized).map(v=>v.id);
    if (!matches.length && code[4]?.length===1) {
      const suffix=normalizeSearch(`${code[1]}${code[2]}(${code[4]})`);
      matches=graph.venues.filter(v=>normalizeSearch(v.label)===suffix).map(v=>v.id);
    }
  }
  if (!matches.length && hasAlias(key)) {
    const override=aliases[key]; matches=typeof override==="string"?[override]:Array.isArray(override)?override:[];
  } else if (!matches.length && !hasAlias(key)) matches=halls.get(key) ?? [];
  const unique=[...new Set(matches)].filter(id=>venueById.has(id));
  const venueId=unique.length===1 ? unique[0] : null;
  const hallName=/\b(?:hall|auditorium)\b/i.test(text) ? text : undefined;
  return {raw:clean(raw),display:venueId?display(venueId):text,venueId,...(hallName?{hallName}:{}),...(note?{note}:{})};
}

export function validatePublicEvents(events: ProgramEvent[]) {
  const ids=new Set<string>();
  for (const event of events) {
    for(const key of Object.keys(event)) if (!(SYNC_CONFIG.publicFields as readonly string[]).includes(key)) throw new Error(`Unexpected event field ${key}`);
    if(ids.has(event.id)) throw new Error(`Duplicate event ID: ${event.id}`); ids.add(event.id);
    for(const venue of event.venues) {
      for(const key of Object.keys(venue)) if (!(SYNC_CONFIG.venueFields as readonly string[]).includes(key)) throw new Error(`Unexpected venue field ${key}`);
      if(venue.venueId && !venueById.has(venue.venueId)) throw new Error(`Unknown venue ID: ${venue.venueId}`);
    }
  }
  const json=JSON.stringify(events);
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(json)) throw new Error("Email address found in generated data");
  if (/(?:^|[^\d])(?:\+?91[\s-]?)?\d{10}(?!\d)/.test(json)) throw new Error("Phone number found in generated data");
}

export function parseWorkbook(buffer: Buffer): ProgramEvent[] {
  const workbook=XLSX.read(buffer,{type:"buffer"});
  const events: ProgramEvent[]=[];
  for (const sheet of SYNC_CONFIG.sheets) {
    if(!workbook.Sheets[sheet]) throw new Error(`Required sheet missing: ${sheet}`);
    const rows=XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheet],{header:1,defval:"",raw:false});
    const rowIndex=rows.findIndex(r=>r.some(c=>header(c)==="event"));
    if(rowIndex<0) throw new Error(`${sheet}: missing Event header`);
    const headings=rows[rowIndex].map(header);
    const index=(aliases: readonly string[])=>headings.findIndex(h=>aliases.some(a=>header(a)===h));
    const columns=Object.fromEntries(Object.entries(SYNC_CONFIG.headers).map(([key,values])=>[key,index(values)])) as Record<keyof typeof SYNC_CONFIG.headers,number>;
    for (const required of ["event","time","venue"] as const) if(columns[required]<0) throw new Error(`${sheet}: missing ${SYNC_CONFIG.headers[required].join(" / ")} header`);
    for (const row of rows.slice(rowIndex+1)) {
      const get=(key: keyof typeof columns)=>columns[key]<0?"":clean(row[columns[key]]);
      const name=get("event"); if(!name) continue;
      const timeSlot=get("time"), time=parseScheduleTime(timeSlot);
      events.push({id:slug(`${sheet}-${name}`),sheet,name,track:get("track"),timeSlot,
        start:time.start,end:time.end,...(time.extraText ? {timeNote:timeSlot} : {}),
        organiser:get("organiser"),posterReleased:/^(true|yes|1)$/i.test(get("poster")),
        venues:splitVenues(get("venue")).map(parseVenue)});
    }
  }
  validatePublicEvents(events);
  return events;
}

function report(events: ProgramEvent[]) {
  const unmatched: string[]=[], empty: string[]=[], unparsed: string[]=[], bookings=new Map<string,{event:string;start:number;end:number}[]>();
  for(const event of events) {
    if(!event.venues.length) empty.push(event.name);
    const time=parseTimeSlot(event.timeSlot);
    if(!event.start) unparsed.push(`${event.name} — ${event.timeSlot || "blank"}`);
    for(const v of event.venues) {
      if(!v.venueId) unmatched.push(`${event.name} — ${v.raw}`);
      else if(time.start!==null && time.end!==null) {
        if(!bookings.has(v.venueId)) bookings.set(v.venueId,[]);
        bookings.get(v.venueId)!.push({event:event.name,start:time.start,end:time.end});
      }
    }
  }
  const overlaps: string[]=[];
  for(const [id,items] of bookings) for(let i=0;i<items.length;i++) for(let j=i+1;j<items.length;j++)
    if(items[i].start<items[j].end && items[j].start<items[i].end)
      overlaps.push(`${id} — ${items[i].event} / ${items[j].event}`);
  return {eventCount:events.length,unmatched,empty,unparsed,overlaps};
}
const sleep=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
async function readWorkbook(path: string) {
  for(let retry=0;;retry++) {
    try { return await readFile(path); }
    catch(error) {
      const code=(error as NodeJS.ErrnoException).code;
      if(retry>=3 || !["EBUSY","EACCES","EPERM"].includes(code??"")) throw error;
      await sleep(1000);
    }
  }
}
async function atomic(path: string, content: string) {
  await mkdir(dirname(path),{recursive:true});
  const temporary=`${path}.${process.pid}.tmp`;
  await writeFile(temporary,content,"utf8");
  await rename(temporary,path);
}
export async function syncEvents(workbookPath=process.env.EVENTS_WORKBOOK_PATH || resolve("data/Program_Events.xlsx"), outputDir=resolve("src/data")) {
  const buffer=await readWorkbook(workbookPath);
  const events=parseWorkbook(buffer);
  const schedule=parseScheduleSheet(XLSX.read(buffer,{type:"buffer"}),events,parseVenue);
  let timeSource: XLSX.WorkBook | null = null;
  try {
    const times = await readWorkbook(join(dirname(workbookPath), "Schedule_Times.xlsx"));
    timeSource = XLSX.read(times, { type: "buffer" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const updatedSchedule = applyScheduleTimes(timeSource, events, schedule.generalItems);
  validatePublicEvents(updatedSchedule.events);
  const publicScheduleItems = JSON.stringify(updatedSchedule.generalItems);
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|\b\d{10}\b/i.test(publicScheduleItems)) {
    throw new Error("Private contact information found in schedule items");
  }
  const summary={...report(events),extraTimes:[
    ...events.filter(e=>e.timeNote).map(e=>`${e.name} — ${e.timeNote}`),...schedule.extraTimes
  ],skippedDuplicates:schedule.skippedDuplicates,unmatchedGeneral:schedule.unmatchedGeneral,
    unparsedGeneral:schedule.unparsedGeneral,scheduleTimeWarnings:updatedSchedule.warnings};
  const section=(name:string,items:string[])=>`## ${name}\n\n${items.length?items.map(x=>`- ${x}`).join("\n"):"None."}\n`;
  const markdown="# Event sync report\n\nGenerated by scripts/sync-events.ts. Do not edit generated files.\n\n"+
    `Events: ${events.length}\n\n`+section("Unmatched or ambiguous venues",summary.unmatched)+"\n"+
    section("Events without venues",summary.empty)+"\n"+section("Unparsed time slots",summary.unparsed)+"\n"+section("Double bookings",summary.overlaps)+"\n"+
    section("Time cells with extra text",summary.extraTimes)+"\n"+section("Schedule cells skipped as duplicates",summary.skippedDuplicates)+"\n"+
    section("General items without a venue match",summary.unmatchedGeneral)+"\n"+section("General items moved to Time to be announced",summary.unparsedGeneral);
  const reportWithScheduleWarnings = markdown + "\n" + section("Schedule times to confirm", updatedSchedule.warnings);
  const json=(v:unknown)=>JSON.stringify(v,null,2)+"\n";
  await atomic(join(outputDir,"sync-report.json"),json(summary));
  await atomic(join(outputDir,"sync-report.md"),reportWithScheduleWarnings);
  await atomic(join(outputDir,"schedule.generated.json"),json({
    generalItems:updatedSchedule.generalItems, events:updatedSchedule.events
  }));
  // Publish the validated event file last so the client only sees complete data.
  await atomic(join(outputDir,"events.generated.json"),json(events));
  return {events,summary};
}
if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  try { const {events}=await syncEvents(); console.log(`Synced ${events.length} events.`); }
  catch(error) { console.error("Event sync failed:",error); process.exitCode=1; }
}
