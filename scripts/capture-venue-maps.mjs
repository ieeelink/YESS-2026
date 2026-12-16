import { chromium } from "playwright-core";
import { readFileSync, readdirSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const review = process.argv.includes("--review");
const output = review ? "tmp/venue-v2-review/maps" : "docs/venue-v2-screenshots";
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  for (const file of readdirSync("tmp/venue-v2-debug").filter(f => f.endsWith(".debug.svg") && (review || /^(A-|B-|campus)/.test(f)))) {
    const svg = readFileSync(join("tmp/venue-v2-debug", file), "utf8");
    await page.setContent(`<html><style>html,body{margin:0;background:#111820}svg{display:block;width:100%;height:auto}</style><body>${svg}</body></html>`);
    await page.locator("svg").screenshot({ path: join(output, file.replace(".debug.svg", ".png")) });
  }
} finally { await browser.close(); }
