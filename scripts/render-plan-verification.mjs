import { chromium } from "playwright-core";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { renderFloor } from "../src/venues/render-floor.ts";
import { withWashrooms } from "../src/venues/washrooms.ts";

// The input may be the measurement export or the checked-in venue data.
const input=process.argv[2] ?? "src/venues/data";
const staged=input.includes("venue-plan-export");
const floorDir=staged ? input : join(input,"floors");
const names=readdirSync(floorDir).filter(n=>/^[A-Z]-.+\.json$/.test(n));
const raw=names.map(n=>JSON.parse(readFileSync(join(floorDir,n),"utf8")));
const washrooms=JSON.parse(readFileSync(join(input,"washrooms.json"),"utf8"));
const selected=process.argv[3] ? new Set(process.argv[3].split(",")) : undefined;
const floors=withWashrooms(raw,washrooms).filter(f=>f.planSource && (!selected || selected.has(f.id)));
const out="tmp/venue-verify-render";
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:"msedge",headless:true});
try {
  const page=await browser.newPage({viewport:{width:1400,height:900},deviceScaleFactor:1});
  for (const floor of floors) {
    const [, , w,h]=floor.viewBox;
    await page.setContent(`<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block;width:${w}px;height:${h}px}</style>${renderFloor(floor)}`);
    await page.locator("svg").screenshot({path:join(out,floor.id+".png"),omitBackground:true,timeout:60000});
    console.log("Rendered "+floor.id);
  }
} finally { await browser.close(); }
