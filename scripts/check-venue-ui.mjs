import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server=process.env.VENUE_TEST_URL ? undefined : await createServer({server:{host:"127.0.0.1",port:4191,strictPort:true}});
if (server) await server.listen();
const base=process.env.VENUE_TEST_URL || "http://127.0.0.1:4191";
const browser=await chromium.launch({channel:"msedge",headless:true});
try {
  for (const width of [1280,360]) {
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto(base+"/venues/?to=A-304(a)");
    assert.equal(await page.locator("[data-view-block]").inputValue(),"A");
    assert.equal(await page.locator("[data-view-floor]").inputValue(),"2");
    assert.match(await page.locator("[data-view-card]").innerText(),/A-304\(a\)/);
    assert.equal(await page.locator("#venueDestination").inputValue(),"A-304(a) · A Block");
    const floorOptions=await page.locator("[data-view-floor] option").allTextContents();
    assert.deepEqual(floorOptions,["Ground Floor","Second Floor"]);
    await page.locator("[data-view-floor]").selectOption("0");
    await page.locator('[data-view-map] [data-room="A-103"]').press("Enter");
    assert.match(await page.locator("[data-view-card]").innerText(),/A-103 · A Block/);
    await page.getByRole("button",{name:"Get directions here"}).click();
    assert.equal(await page.locator("#venueDestination").inputValue(),"A-103 · A Block");
    await page.locator("#venueStart").fill("main gate");
    await page.getByRole("option",{name:"MBCET Main Gate"}).click();
    await page.locator("#venueDestination").fill("a304a");
    await page.locator("#venueDestination").press("ArrowDown");
    await page.locator("#venueDestination").press("Enter");
    await page.getByRole("button",{name:"Get directions",exact:true}).click();
    assert.match(await page.locator("[data-summary]").innerText(),/3 steps · Different block/);
    assert.equal(await page.locator("[data-legs] button").count(),3);
    await page.getByRole("button",{name:"Next",exact:true}).click();
    assert.match(await page.locator("[data-floor-change]").innerText(),/USE HIGHLIGHTED STAIRCASE/);
    await page.getByRole("button",{name:"Next",exact:true}).click();
    assert.equal(await page.locator("[data-arrived]").isVisible(),true);
    assert.match(await page.locator("[data-steps]").innerText(),/A-304\(a\)/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,"horizontal overflow at "+width);
    await page.goto(base+"/venues/?from=A-304(a)&to=B-104");
    const campusMarks=page.locator("[data-route-panel] [data-campus-route-marks]");
    assert.match(await campusMarks.textContent(),/Exit A Block/);
    assert.match(await campusMarks.textContent(),/Enter B Block/);
    assert.equal(await page.locator('[data-route-panel] [data-route-overlay] polyline').nth(1).getAttribute("stroke"),"#c4a7ff");
    assert.equal(await page.locator('[data-route-panel] [data-route-overlay] polyline').nth(1).getAttribute("stroke-dasharray"),"4 8");
    assert.ok(await page.locator('[data-route-panel] [data-route-overlay] [data-route-chevron]').count()>0);
    await page.getByRole("button",{name:"Inside A"}).click();
    assert.match(await page.locator("[data-map-title]").innerText(),/A Block · Second Floor/);
    await page.getByRole("button",{name:"Campus",exact:true}).click();
    assert.match(await page.locator("[data-map-title]").innerText(),/Campus map/);
    await page.goto(base+"/venues/?from=A-109&to=A-304(a)");
    await page.locator("[data-stepfree]").check();
    assert.equal(await page.locator("[data-fallback]").isVisible(),true);
    assert.equal(await page.locator("[data-legs] button").count(),0);
    await page.goto(base+"/venues/?from=campus:gate&to=B-201");
    await page.getByRole("button",{name:"Step 2",exact:true}).click();
    const approach=page.locator("[data-route-panel] [data-route-overlay] polyline").nth(1);
    assert.equal(await approach.getAttribute("points"),"864,487 864,478 754,478 754,368.5 512,368.5 512,368");
    for (const size of [width,width===360?1280:360]) {
      await page.setViewportSize({width:size,height:900});
      await page.waitForFunction(()=>{
        const viewport=document.querySelector("[data-route-panel] .venue-map-viewport");
        const svg=viewport?.querySelector("svg"),box=svg?.viewBox.baseVal;
        return Boolean(viewport && box && viewport.clientHeight &&
          Math.abs(box.width/box.height-viewport.clientWidth/viewport.clientHeight)<.01);
      });
      assert.equal(await approach.evaluate(el=>{
        const line=el,box=line.ownerSVGElement.viewBox.baseVal;
        return [...Array(line.points.numberOfItems)].every((_,i)=>{
          const p=line.points.getItem(i);
          return p.x>=box.x && p.x<=box.x+box.width && p.y>=box.y && p.y<=box.y+box.height;
        });
      }),true,"stair approach remains in view at "+size);
    }
    await page.setViewportSize({width,height:900});
    for (const [from,to,inside] of [["campus:gate","F-201",false],["F-201","campus:gate",true]]) {
      await page.goto(base+"/venues/?from="+from+"&to="+to);
      if (inside) await page.getByRole("button",{name:"Inside F"}).click();
      else await page.getByRole("button",{name:"Step 2",exact:true}).click();
      assert.equal(await page.locator("[data-map-parts]").isVisible(),true);
      const firstFloor=await page.locator("[data-map-title]").innerText();
      await page.getByRole("button",{name:"Next floor"}).click();
      assert.notEqual(await page.locator("[data-map-title]").innerText(),firstFloor);
      assert.ok(await page.locator("[data-route-panel] [data-route-overlay] polyline").count()>=2);
      await page.getByRole("button",{name:"Previous floor"}).click();
      assert.equal(await page.locator("[data-map-title]").innerText(),firstFloor);
    }
    await page.goto(base+"/venues/");
    await page.getByRole("button",{name:"Open navigation"}).click();
    const nav=page.getByRole("navigation",{name:"Main navigation"});
    for (const name of ["Home","The date","About","Highlights","Programme","The host","Collaborators","Events","Venue map"]) {
      assert.equal(await nav.getByRole("link",{name,exact:true}).count(),1);
    }
    await page.getByRole("button",{name:"Close navigation"}).press("Escape");
    assert.equal(await nav.isVisible(),false);
    await page.getByRole("button",{name:"Open navigation"}).click();
    await nav.getByRole("link",{name:"About",exact:true}).click();
    await page.waitForURL("**/#about");
    await page.locator("#about").waitFor();
    await page.goto(base+"/venues/?to=B-104");
    await page.locator("[data-view-card] h3").waitFor();
    assert.ok(await page.locator("#venueDestination").inputValue());
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log("Desktop and 360px venue UI checks passed.");
} finally {await browser.close();await server?.close();}
