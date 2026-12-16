import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server=await createServer({server:{host:"127.0.0.1",port:42817,strictPort:true}});
await server.listen();
const port=server.httpServer.address().port;
const browser=await chromium.launch({channel:"msedge",headless:true});
try {
  const page=await browser.newPage({viewport:{width:360,height:800},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto(`http://127.0.0.1:${port}/venues/?to=B-117`,{waitUntil:"networkidle"});
  await page.locator("[data-view-map] svg").waitFor();
  assert.equal(await page.locator("[data-view-block]").inputValue(),"B");
  assert.equal(await page.locator("[data-view-floor]").inputValue(),"0");
  assert.equal(await page.locator('[data-view-map] svg [fill="#22c55e"]').count(),1);
  assert.ok(await page.locator("[data-view-map] + .venue-washroom-legend span").count());
  for (const chip of await page.locator("[data-facility$=washroom]").all()) {
    await chip.scrollIntoViewIfNeeded();
    const b=await chip.boundingBox();
    assert.ok(b && b.x>=0 && b.x+b.width<=361,"facility chip fits viewport");
    await chip.click();
  }
  const dimensions=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(dimensions.scroll<=dimensions.width,JSON.stringify(dimensions));
  assert.deepEqual(errors,[]);
  console.log("360px mobile map, whole-room highlight, legend and washroom chips passed",dimensions);
} finally { await browser.close(); await server.close(); }
