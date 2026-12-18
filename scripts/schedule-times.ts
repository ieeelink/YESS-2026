import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import XLSX from "xlsx";
import { parseScheduleTime } from "../src/schedule/time.ts";
import type { GeneralItem } from "../src/schedule/types.ts";
import type { ProgramEvent } from "../src/venues/event-types.ts";

const clean = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();
const key = (value: string) => clean(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const slug = (value: string) => key(value).replace(/ /g, "-");
const adjustments = JSON.parse(readFileSync(resolve("src/data/schedule-adjustments.json"), "utf8")) as {
  aliases: Record<string, string>; generalItems: GeneralItem[];
};

function parseTime(raw: string, previousStart: string | null = null) {
  let input = raw;
  // Closing items without a meridiem retain the period of their existing schedule entry.
  if (previousStart && !/\b(?:am|pm)\b/i.test(raw) && /^\d{1,2}(?::\d{2})?\s*[-–—]\s*\d{1,2}(?::\d{2})?$/.test(raw)) {
    const period = Number(previousStart.slice(0, 2)) >= 12 ? "pm" : "am";
    input = raw.split(/\s*[-–—]\s*/).map(part => part + period).join(" - ");
  }
  const parsed = parseScheduleTime(input);
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const unusuallyLong = parsed.start && parsed.end && minutes(parsed.end) - minutes(parsed.start) > 12 * 60;
  return unusuallyLong ? { start: null, end: null, extraText: false } : parsed;
}

export function applyScheduleTimes(
  source: XLSX.WorkBook | null, events: ProgramEvent[], generalItems: GeneralItem[]
) {
  const scheduleEvents = events.map(event => ({ ...event }));
  const items = [...generalItems.map(item => ({ ...item })), ...adjustments.generalItems.map(item => ({ ...item }))];
  const warnings: string[] = [];
  if (!source) return { events: scheduleEvents, generalItems: items, warnings };
  const sheet = source.Sheets[source.SheetNames[0]];
  if (!sheet) throw new Error("Schedule times workbook has no sheet");
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: false });
  const matchKey = (name: string) => adjustments.aliases[key(name)] ?? key(name);
  const eventIndex = new Map(scheduleEvents.map((event, index) => [key(event.name), index]));
  const itemIndex = new Map(items.map((item, index) => [key(item.text), index]));
  const seen = new Set<string>();
  for (const row of rows) {
    let name = clean(row[0]), raw = clean(row[1]);
    if (!name || (key(name) === "event" && key(raw) === "time slot")) continue;
    if (!raw) {
      const inline = name.match(/^(.*?)\s+(\d{1,2}(?::\d{2})?\s*[-–—]\s*\d{1,2}(?::\d{2})?)$/);
      if (inline) { name = clean(inline[1]); raw = clean(inline[2]); }
    }
    const target = matchKey(name);
    if (seen.has(target)) throw new Error(`Duplicate schedule time entry: ${name}`);
    seen.add(target);
    const eventPosition = eventIndex.get(target), itemPosition = itemIndex.get(target);
    const previous = itemPosition !== undefined ? items[itemPosition].start : null;
    const time = parseTime(raw, previous);
    if (!time.start) warnings.push(`${name} — ${raw || "blank"} (time to be announced)`);
    if (itemPosition !== undefined) {
      items[itemPosition] = { ...items[itemPosition], text: name[0].toUpperCase() + name.slice(1), start: time.start, end: time.end,
        ...((time.extraText || !time.start) ? { timeNote: raw } : {}) };
    } else if (eventPosition !== undefined) {
      scheduleEvents[eventPosition] = { ...scheduleEvents[eventPosition], name, timeSlot: raw,
        start: time.start, end: time.end, timeNote: time.extraText || !time.start ? raw : undefined };
    } else {
      const id = `schedule-times-${slug(name)}`;
      scheduleEvents.push({ id, sheet: "Schedule_Times", name: name[0].toUpperCase() + name.slice(1),
        track: "", organiser: "", posterReleased: false, venues: [], timeSlot: raw,
        start: time.start, end: time.end, ...((time.extraText || !time.start) ? { timeNote: raw } : {}) });
    }
  }
  return { events: scheduleEvents, generalItems: items, warnings };
}
