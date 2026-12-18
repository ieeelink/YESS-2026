import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, unlink, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import XLSX from "xlsx";
import { parseVenue, parseWorkbook, syncEvents } from "../scripts/sync-events.ts";
import { parseTimeSlot } from "../src/venues/time.ts";

const headings = ["POC email", "Location", "Time Slot", "Event", "Poster Released", "SLT/SB", "Track", "POC number"];
function fixture(rows: unknown[][], header = headings, omit?: string): Buffer {
  const book = XLSX.utils.book_new();
  for (const name of ["SLT", "SB", "Startup", "Games"]) {
    if (name === omit) continue;
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([header, ...(name === "SLT" ? rows : [])]), name);
  }
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["Time", "Hall"]]), "Schedule");
  return XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
const row = (event: string, venue: string) => ["private@example.org", venue, "10am to 1pm", event, "Yes", "IEEE", "Track", "9876543210"];

test("venue aliases, ambiguity, notes and spelling", () => {
  assert.equal(parseVenue("Senetoos Hall").venueId, parseVenue("Senetos Hall").venueId);
  assert.equal(parseVenue("Senetos Hall").venueId, null);
  assert.equal(parseVenue("Shanon Hall").venueId, "B-104");
  assert.equal(parseVenue("Shannon Hall").venueId, "B-104");
  assert.equal(parseVenue("B305A").venueId, "B-305(a)");
  assert.equal(parseVenue("A304").venueId, null);
  assert.equal(parseVenue("CAD Lab").venueId, null);
  const events = parseWorkbook(fixture([
    row("Test", "B116(LAB) and B108 (Project lab)"),
    row("Other", "B-block Shanon Hall and B106(Guest Refreshments)"),
    row("Blank", "")
  ]));
  assert.deepEqual(events[0].venues.map(v => [v.venueId, v.note]), [["B-116", "LAB"], ["B-108", "Project lab"]]);
  assert.deepEqual(events[1].venues.map(v => [v.venueId, v.note]), [["B-104", undefined], [null, "Guest Refreshments"]]);
  assert.deepEqual(events[2].venues, []);
  assert.doesNotMatch(JSON.stringify(events), /private@example|9876543210|POC/);
});

test("required sheets, headers, duplicate IDs and private data fail closed", () => {
  assert.throws(() => parseWorkbook(fixture([], headings, "Games")), /Required sheet/);
  assert.throws(() => parseWorkbook(fixture([], headings.map(h => h === "Location" ? "Other" : h))), /missing Venue \/ Location/);
  assert.throws(() => parseWorkbook(fixture([row("Same", "B212"), row("Same", "B216")])), /Duplicate event ID/);
  assert.throws(() => parseWorkbook(fixture([row("test@example.org", "B212")])), /Email address/);
  assert.throws(() => parseWorkbook(fixture([row("Call 9876543210", "B212")])), /Phone number/);
});

test("time parsing retains uncertainty", () => {
  assert.deepEqual(parseTimeSlot("10am to 1pm"), { start: 600, end: 780 });
  assert.deepEqual(parseTimeSlot("10:00am to 1:30pm = > event: 11:30 to 1:30pm"), { start: 600, end: 810 });
  assert.deepEqual(parseTimeSlot("TBA"), { start: null, end: null });
});

test("atomic sync updates venues, removes rows and retains good data on failure", async () => {
  const dir = await mkdtemp(join(tmpdir(), "yess-events-test-"));
  const workbook = join(dir, "fixture.xlsx");
  const output = join(dir, "output");
  const { mkdir } = await import("node:fs/promises");
  await mkdir(output);
  try {
    await writeFile(workbook, fixture([row("Aerobuild: Glider Challenge", "B212"), row("Delete me", "B108")]));
    await syncEvents(workbook, output);
    await writeFile(workbook, fixture([row("Aerobuild: Glider Challenge", "B216")]));
    await syncEvents(workbook, output);
    const path = join(output, "events.generated.json");
    const good = await readFile(path, "utf8");
    const events = JSON.parse(good);
    assert.equal(events.length, 1);
    assert.equal(events[0].venues[0].venueId, "B-216");
    assert.equal(events[0].venues[0].display, "B-216 · B Block");
    await writeFile(workbook, fixture([], headings.map(h => h === "Event" ? "Other" : h)));
    await assert.rejects(syncEvents(workbook, output), /missing Event header/);
    assert.equal(await readFile(path, "utf8"), good);
    await writeFile(workbook, fixture([row("Restored", "B212")]));
    assert.equal((await syncEvents(workbook, output)).events[0].name, "Restored");
  } finally {
    for (const name of ["events.generated.json", "schedule.generated.json", "sync-report.json", "sync-report.md"]) await unlink(join(output, name)).catch(() => {});
    await rmdir(output); await unlink(workbook).catch(() => {}); await rmdir(dir);
  }
});

test("current workbook reports A-308 and B-109 overlaps", async () => {
  const dir = await mkdtemp(join(tmpdir(), "yess-report-test-"));
  try {
    const { summary } = await syncEvents("data/Program_Events.xlsx", dir);
    assert.ok(summary.overlaps.some(x => x.startsWith("A-308")));
    assert.ok(summary.overlaps.some(x => x.startsWith("B-109")));
  } finally {
    for (const name of ["events.generated.json", "schedule.generated.json", "sync-report.json", "sync-report.md"]) await unlink(join(dir, name)).catch(() => {});
    await rmdir(dir);
  }
});
