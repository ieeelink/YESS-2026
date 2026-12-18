import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rename, unlink, rmdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import XLSX from "xlsx";
import { syncEvents } from "./sync-events.ts";

// The watcher edits a disposable copy. Restore generated files from the real workbook afterward.
const dir = await mkdtemp(resolve("tmp/schedule-watch-"));
const file = join(dir, "Program_Events.xlsx"), staging = join(dir, "save.tmp");
const original = resolve("data/Program_Events.xlsx");
const book = XLSX.read(await readFile(original), { type: "buffer" });
const sheet = book.Sheets.SLT;
const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
const row = rows.findIndex(r => String(r[0]).startsWith("Aerobuild:"));
const timeCol = rows[0].findIndex(v => String(v).trim().toLowerCase() === "time slot");
const venueCol = rows[0].findIndex(v => String(v).trim().toLowerCase() === "venue");
assert.ok(row > 0 && timeCol >= 0 && venueCol >= 0);
const save = async () => {
  await writeFile(staging, XLSX.write(book, { type: "buffer", bookType: "xlsx" }));
  await rename(staging, file);
};
let server, browser;
try {
  await save();
  process.env.EVENTS_WORKBOOK_PATH = file;
  await syncEvents(file);
  server = await createServer({ server: { host: "127.0.0.1", port: 4195, strictPort: true } });
  await server.listen();
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const base = "http://127.0.0.1:4195";
  for (const width of [1280, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: "reduce" });
    const errors = [];
    await page.addInitScript(() => {
      window.scheduleShifts = [];
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.scheduleShifts.push({
          value: entry.value, sources: entry.sources.map(source => source.node?.nodeName + "." + (source.node?.className || ""))
        });
      }).observe({ type: "layout-shift", buffered: true });
    });
    page.on("pageerror", error => errors.push(error.message));
    await page.clock.setFixedTime(new Date("2026-12-19T10:15:00+05:30"));
    await page.goto(base + "/schedule");
    await page.getByRole("heading", { name: "Schedule", exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    if (process.env.SCHEDULE_PREVIEW) await page.screenshot({ path: `tmp/schedule-${width}.png` });
    const shifts = await page.evaluate(() => window.scheduleShifts);
    const cls = shifts.reduce((sum, entry) => sum + entry.value, 0);
    console.log(`${width}px initial layout shift: ${cls}`);
    if (cls) console.log("Shift sources", JSON.stringify(shifts));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(await page.locator(".schedule-date").innerText(), "19 December 2026");
    assert.ok(await page.locator(".schedule-live").count() > 0);
    assert.equal(await page.getByRole("heading", { name: "Time to be announced" }).count(), 1);
    const expand = page.getByRole("button", { name: /Show all \d+ events/ }).first();
    await expand.waitFor();
    const groupIndex = await expand.evaluate(el => [...document.querySelectorAll(".schedule-group")].indexOf(el.closest(".schedule-group")));
    const group = page.locator(".schedule-group").nth(groupIndex);
    const before = await group.locator("article").count();
    await expand.click();
    assert.ok(await group.locator("article").count() > before);
    const innovate = page.getByRole("button", { name: "Innovate", exact: true });
    await innovate.focus();
    await page.keyboard.press("Enter");
    assert.equal(await innovate.getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator(".schedule-main, .schedule-break").count(), 0);
    assert.ok(await page.locator(".schedule-card--innovate").count() > 0);
    assert.equal(await page.locator(".schedule-expand").count(), 0);
    assert.doesNotMatch(await page.locator(".schedule-panel").innerText(), /[\w.+-]+@[\w.-]+\.\w+|\b\d{10}\b/);
    const link = page.locator(".schedule-venue-link").first();
    assert.match(await link.getAttribute("href"), /^\/venues\?to=/);
    await link.click();
    await page.locator("[data-venues-page]").waitFor();
    await page.goBack();
    await page.getByRole("heading", { name: "Schedule", exact: true }).waitFor();
    const heading = page.locator(".schedule-group-heading").first();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await heading.evaluate(el => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + 200, behavior: "instant" }));
    await page.waitForFunction(top => Math.abs(document.querySelector(".schedule-group-heading").getBoundingClientRect().top - top) < 3,
      width <= 640 ? 64 : 72, { timeout: 5000 });
    assert.deepEqual(errors, []);
    await page.close();
  }
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.goto(base + "/schedule/");
  await page.getByRole("heading", { name: "Schedule", exact: true }).waitFor();
  sheet[XLSX.utils.encode_cell({ r: row, c: timeCol })] = { t: "s", v: "8:30am to 9:00am" };
  sheet[XLSX.utils.encode_cell({ r: row, c: venueCol })] = { t: "s", v: "B216" };
  await save();
  const changed = page.locator(".schedule-group").filter({ has: page.getByRole("heading", { name: "8:30 AM" }) });
  await changed.waitFor({ timeout: 20000 });
  assert.ok(await changed.getByRole("link", { name: /B-216/ }).count() > 0);
  await page.close();
  console.log("Schedule desktop, mobile, filters, expansion, links, live state and workbook watch passed.");
} finally {
  await browser?.close();
  await server?.close();
  delete process.env.EVENTS_WORKBOOK_PATH;
  await syncEvents(original);
  await unlink(staging).catch(() => {});
  await unlink(file).catch(() => {});
  await rmdir(dir);
}
