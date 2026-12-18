import XLSX from "xlsx";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseScheduleTime } from "../src/schedule/time.ts";
import type { GeneralItem, ScheduleVenue } from "../src/schedule/types.ts";
import type { EventVenue, ProgramEvent } from "../src/venues/event-types.ts";

const clean = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();
const key = (value: string) => clean(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const title = (value: string) => /[A-Z]/.test(value) && value === value.toUpperCase()
  ? value.toLowerCase().replace(/\b[a-z]+\b/g, word => ["of", "and", "the", "to", "for"].includes(word) ? word : word[0].toUpperCase() + word.slice(1)).replace(/^./, c => c.toUpperCase())
  : value;
const cellText = (cell: XLSX.CellObject | undefined) => {
  if (!cell || cell.v == null) return "";
  if (cell.t === "n" && typeof cell.v === "number" && cell.v >= 0 && cell.v < 1 && !cell.z) {
    const mins = Math.round(cell.v * 1440);
    return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
  }
  return clean(XLSX.utils.format_cell(cell));
};

export function parseScheduleSheet(
  workbook: XLSX.WorkBook, events: ProgramEvent[], parseVenue: (text: string) => EventVenue
) {
  const sheet = workbook.Sheets.Schedule;
  const overrides = JSON.parse(readFileSync(resolve("src/data/schedule-overrides.json"), "utf8")) as Record<string, string>;
  const generalItems: GeneralItem[] = [];
  const skippedDuplicates: string[] = [], unmatchedGeneral: string[] = [], extraTimes: string[] = [], unparsedGeneral: string[] = [];
  if (!sheet) throw new Error("Required sheet missing: Schedule");
  const eventNames = new Set(events.map(event => key(event.name)));
  const merges = sheet["!merges"] ?? [];
  const timeAt = (row: number) => {
    const merge = merges.find(m => m.s.c === 0 && m.e.c === 0 && m.s.r <= row && m.e.r >= row);
    return cellText(sheet[XLSX.utils.encode_cell({ c: 0, r: merge?.s.r ?? row })]);
  };
  const venueFor = (column: number): ScheduleVenue => {
    const header = cellText(sheet[XLSX.utils.encode_cell({ c: column, r: 0 })]);
    const hall = clean(header.replace(/\(\s*\d+\s*\)/g, "").replace(/\s+[A-Z]\s*[- ]?\s*\d{2,3}[a-z]?$/i, ""));
    const isRoom = /^[a-z]\s*[- ]?\s*\d{2,3}[a-z]?$/i.test(hall);
    const match = parseVenue(hall);
    return { hall: isRoom ? "" : hall, display: match.venueId ? match.display : hall, venueId: match.venueId };
  };
  const addresses = Object.keys(sheet).filter(a => /^[A-Z]+[1-9]\d*$/.test(a))
    .sort((a, b) => { const x = XLSX.utils.decode_cell(a), y = XLSX.utils.decode_cell(b); return x.r - y.r || x.c - y.c; });
  for (const address of addresses) {
    const { r, c } = XLSX.utils.decode_cell(address);
    if (r === 0 || c === 0) continue;
    const raw = cellText(sheet[address]);
    if (!raw) continue;
    if (eventNames.has(key(raw))) { skippedDuplicates.push(`${address} — ${raw}`); continue; }
    const merge = merges.find(m => m.s.r === r && m.s.c === c);
    const first = parseScheduleTime(timeAt(r));
    const last = parseScheduleTime(timeAt(merge?.e.r ?? r));
    const normalized = title(raw);
    const text = overrides[normalized] ?? overrides[raw] ?? normalized;
    const venue = venueFor(c);
    const end = last.end;
    const timeNote = first.extraText ? timeAt(r) : undefined;
    if (timeNote) extraTimes.push(`Schedule ${address} — ${timeNote}`);
    if (!first.start) unparsedGeneral.push(`${address} — ${text}`);
    if (!venue.venueId) unmatchedGeneral.push(`${text} — ${venue.hall || venue.display || "No hall header"}`);
    generalItems.push({ id: `schedule-${address.toLowerCase()}`, text,
      kind: /break|lunch|refreshment|networking/i.test(raw) ? "break" : "main",
      venue, start: first.start, end, ...(timeNote ? { timeNote } : {}) });
  }
  const json = JSON.stringify(generalItems);
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(json) || /(?:^|[^\d])(?:\+?91[\s-]?)?\d{10}(?!\d)/.test(json)) {
    throw new Error("Private contact information found in Schedule sheet");
  }
  return { generalItems, skippedDuplicates, unmatchedGeneral, extraTimes, unparsedGeneral };
}
