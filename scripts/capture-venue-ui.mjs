import { chromium } from "playwright-core";
import { createServer } from "vite";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const server=await createServer({server:{host:"127.0.0.1",port:4192,strictPort:true}});
await server.listen();
const browser=await chromium.launch({channel:"msedge",headless:true});
mkdirSync("docs/venue-ui",{recursive:true});
try {
  const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1,reducedMotion:"reduce"});
  for (const [name,query,title] of [
    ["B-ground-B-104","from=B-101&to=B-104","B Block · Ground Floor"],
    ["A-floor-change","from=A-109&to=A-303","A Block · Ground Floor"]
  ]) {
    await page.goto("http://127.0.0.1:4192/venues/?"+query);
    await page.locator("[data-route-panel]").waitFor({state:"visible"});
    assert.equal(await page.locator("[data-map-title]").innerText(),title);
    assert.equal(await page.locator(".venue-map-warning").count(),0);
    if (name==="A-floor-change") assert.match(await page.locator("[data-floor-change]").innerText(),/Go up to the Second Floor/);
    await page.locator("[data-route-panel]").screenshot({path:"docs/venue-ui/"+name+".png",animations:"disabled"});
  }
  await page.close();
  console.log("Venue UI screenshots saved in docs/venue-ui.");
} finally {await browser.close();await server.close();}
