import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import XLSX from "xlsx";
import { parseScheduleTime, formatScheduleTime } from "../src/schedule/time.ts";
import { groupSchedule } from "../src/schedule/groups.ts";
import { parseScheduleSheet } from "../scripts/schedule-sync.ts";
import { applyScheduleTimes } from "../scripts/schedule-times.ts";
import { parseVenue, parseWorkbook } from "../scripts/sync-events.ts";
import type { ProgramEvent } from "../src/venues/event-types.ts";

test("parses workbook time formats and keeps extra text", () => {
  for (const [raw, start, end] of [
    ["10am to 1pm", "10:00", "13:00"], ["10am -12pm", "10:00", "12:00"],
    ["10am - 12pm", "10:00", "12:00"], ["11:30am to 1pm", "11:30", "13:00"],
    ["1:30pm - 4:30pm", "13:30", "16:30"], ["10:30am - 1pm", "10:30", "13:00"],
    ["2pm to 4:30pm", "14:00", "16:30"], ["10 - 1pm", "10:00", "13:00"],
    ["9:00 AM", "09:00", null], ["4:00 PM - 5:00 PM", "16:00", "17:00"]
  ] as const) {
    assert.deepEqual(parseScheduleTime(raw), { start, end, extraText: false }, raw);
  }
  assert.deepEqual(parseScheduleTime("10:00am to 1:30pm = > event: 11:30 to 1:30pm"),
    { start: "10:00", end: "13:30", extraText: true });
  assert.deepEqual(parseScheduleTime("TBA"), { start: null, end: null, extraText: false });
  assert.equal(formatScheduleTime("10:00", "13:00"), "10:00 AM – 1:00 PM");
});

test("schedule grid uses merged times and skips duplicate event names", () => {
  const book = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([
    ["Time", "Pascal Hall (60) B304", "A105"],
    ["10:00 AM - 10:30 AM", "Workshop", "Lunch"],
    ["10:30 AM - 11:00 AM", "", "Existing event"]
  ]);
  sheet["!merges"] = [XLSX.utils.decode_range("B2:B3")];
  XLSX.utils.book_append_sheet(book, sheet, "Schedule");
  const event: ProgramEvent = { id: "e", sheet: "SLT", name: "Existing event", track: "", organiser: "",
    timeSlot: "", start: null, end: null, posterReleased: false, venues: [] };
  const result = parseScheduleSheet(book, [event], parseVenue);
  assert.equal(result.generalItems.length, 2);
  assert.equal(result.generalItems[0].start, "10:00");
  assert.equal(result.generalItems[0].end, "11:00");
  assert.equal(result.generalItems[0].venue.venueId, "B-304(a)");
  assert.equal(result.generalItems[1].kind, "break");
  assert.equal(result.skippedDuplicates.length, 1);
});

test("generated schedule reflects both workbooks and the requested registration", async () => {
  const buffer = await readFile("data/Program_Events.xlsx");
  const events = parseWorkbook(buffer);
  const schedule = parseScheduleSheet(XLSX.read(buffer, { type: "buffer" }), events, parseVenue);
  const generated = JSON.parse(await readFile("src/data/schedule.generated.json", "utf8"));
  const generatedEvents = JSON.parse(await readFile("src/data/events.generated.json", "utf8")) as ProgramEvent[];
  const times = XLSX.read(await readFile("data/Schedule_Times.xlsx"), { type: "buffer" });
  const updated = applyScheduleTimes(times, events, schedule.generalItems);
  assert.deepEqual(generated, JSON.parse(JSON.stringify({ generalItems: updated.generalItems, events: updated.events })));
  assert.deepEqual(generatedEvents, events);
  const json = JSON.stringify(generated);
  assert.doesNotMatch(json, /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|\b\d{10}\b/i);
  const groups = groupSchedule(generated.events, generated.generalItems);
  assert.equal(groups[groups.length - 1].start, null);
  assert.ok(groups.some(g => g.cards.length > 6));
  assert.ok(groups.some(g => g.cards.some(c => c.kind === "main" && c.items.length > 1)));
  assert.ok(groups.some(g => g.cards.some(c => c.kind === "break")));
  assert.deepEqual(groups.map(g => g.start ?? "99:99"), groups.map(g => g.start ?? "99:99").sort());
  assert.ok(groups.some(g => g.start === "07:30" && g.cards.some(c => c.kind === "main" && c.items.some(i => i.text === "Registration"))));
  const opening = groups.find(g => g.start === "09:00")?.cards.find(c => c.kind === "main");
  assert.ok(opening?.kind === "main");
  assert.deepEqual(opening.items.slice(-2).map(i => i.text), ["Felicitation", "Vote of Thanks"]);
  assert.equal(generated.events.find((e: ProgramEvent) => e.name === "Beyond the ordinary")?.end, "13:40");
  assert.equal(generated.events.find((e: ProgramEvent) => e.name === "Cyber Security Navigator")?.start, null);
  assert.ok(updated.warnings.some(w => w.includes("Cyber Security Navigator")));
});
