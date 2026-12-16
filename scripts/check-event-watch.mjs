import { chromium } from "playwright-core";
import { createServer } from "vite";
import XLSX from "xlsx";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rename, unlink, rmdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { syncEvents } from "./sync-events.ts";

// All edits are made to a disposable copy of the organisers' workbook.
const dir = await mkdtemp(resolve("tmp/event-watch-"));
const file = join(dir, "Program_Events.xlsx"), staging = join(dir, "save.tmp");
const original = resolve("data/Program_Events.xlsx");
const book = XLSX.read(await readFile(original), { type: "buffer" });
const sheet = book.Sheets.SLT;
const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
const venueColumn = rows[0].findIndex(x => String(x).trim().toLowerCase() === "venue");
const eventRow = rows.findIndex(r => String(r[0]).startsWith("Aerobuild:"));
assert.ok(venueColumn >= 0 && eventRow > 0);
const venueCell = XLSX.utils.encode_cell({ r: eventRow, c: venueColumn });
const headerCell = XLSX.utils.encode_cell({ r: 0, c: venueColumn });
const save = async () => {
  await writeFile(staging, XLSX.write(book, { type: "buffer", bookType: "xlsx" }));
  await rename(staging, file);
};
let server, browser, failedSync = false;
const logError = console.error;
console.error = (...args) => { if (String(args[0]).includes("[events] Sync failed")) failedSync = true; logError(...args); };
const until = async (check, message) => {
  const end = Date.now() + 15000;
  while (Date.now() < end) { if (await check()) return; await new Promise(r => setTimeout(r, 150)); }
  throw new Error(message);
};
try {
  await save();
  process.env.EVENTS_WORKBOOK_PATH = file;
  await syncEvents(file);
  server = await createServer({ server: { host: "127.0.0.1", port: 4192, strictPort: true } });
  await server.listen();
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const venue = await browser.newPage();
  const hasVenue=async id=>{
    const data=JSON.parse(await readFile("src/data/events.generated.json","utf8"));
    return data.find(e=>e.name.startsWith("Aerobuild:"))?.venues.some(v=>v.venueId===id);
  };
  await venue.goto("http://127.0.0.1:4192/venues/?to=B-216");
  await until(()=>hasVenue("B-212"),"Initial venue was not synced.");
  sheet[venueCell].v = "B216"; await save();
  await until(()=>hasVenue("B-216"),"Updated venue was not synced.");
  await venue.getByText("Aerobuild: Glider Challenge", { exact: false }).waitFor({ timeout: 15000 });
  const good = await readFile("src/data/events.generated.json", "utf8");
  sheet[headerCell].v = "Invalid header"; await save();
  await until(() => failedSync, "Watcher did not report the invalid workbook.");
  assert.equal(await readFile("src/data/events.generated.json", "utf8"), good);
  assert.equal(await venue.getByText("Aerobuild: Glider Challenge", { exact: false }).count(), 1);
  sheet[headerCell].v = "Venue"; sheet[venueCell].v = "B212"; await save();
  await until(()=>hasVenue("B-212"),"Restored venue was not synced.");
  await venue.getByText("Aerobuild: Glider Challenge", { exact: false }).waitFor({state:"hidden",timeout:15000});
  const privateFile = await fetch("http://127.0.0.1:4192/data/Program_Events.xlsx");
  assert.equal(privateFile.status, 403);
  console.log("Workbook watch, browser updates, privacy and recovery checks passed.");
} finally {
  await browser?.close(); await server?.close();
  console.error = logError;
  delete process.env.EVENTS_WORKBOOK_PATH;
  await syncEvents(original);
  await unlink(staging).catch(() => {}); await unlink(file).catch(() => {}); await rmdir(dir);
}
