import { chromium } from "playwright-core";
import { createServer } from "vite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const source=await readFile("src/event-data.ts","utf8");
const entries=[...source.matchAll(/id: "([^\"]+)", file: "(\.\/[^\"]+)"/g)].map(match=>({id:match[1],file:match[2]}));
const server=await createServer({server:{host:"127.0.0.1",port:4193,strictPort:true},
  define:{"import.meta.env.NEXT_PUBLIC_REGISTRATION_URL":'""'}});
await server.listen();
const browser=await chromium.launch({channel:"msedge",headless:true});
try {
  const base="http://127.0.0.1:4193";
  for (const width of [1280,360]) {
    const page=await browser.newPage({viewport:{width,height:900}});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto(base+"/events/");
    await page.locator(".timeline-action").waitFor();
    const buttons=page.locator(".timeline-poster");
    await buttons.first().waitFor();
    assert.equal(await buttons.count(),entries.length);
    assert.equal(await page.locator("h1").innerText(),"EVENTS");
    const images=page.locator(".timeline-poster img");
    for (let i=0;i<entries.length;i++) {
      assert.ok((await images.nth(i).getAttribute("src")).endsWith(`/events/optimized/${entries[i].id}-800.webp`));
      assert.match(await images.nth(i).getAttribute("srcset"),/480w/);
      assert.equal(await images.nth(i).getAttribute("loading"),i<2 ? "eager" : "lazy");
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    const track=await page.locator(".timeline-track").boundingBox();
    const slots=page.locator(".timeline-slot");
    const first=await slots.nth(0).boundingBox(),second=await slots.nth(1).boundingBox();
    if (width<768) assert.ok(first.x>track.x && second.x>track.x);
    else assert.ok(first.x+first.width<track.x && second.x>track.x,JSON.stringify({first,second,track}));
    const explore=page.getByRole("link",{name:"Explore more, opens the registration portal in a new tab"});
    assert.equal(await explore.getAttribute("href"),"https://events.yess.ieee-link.org");
    assert.equal(await explore.getAttribute("target"),"_blank");
    assert.equal(await explore.getAttribute("rel"),"noopener noreferrer");
    assert.equal(await page.getByText("Portal link coming soon.").count(),0);
    if (width===1280) {
      await page.context().route("https://events.yess.ieee-link.org/**",route=>route.fulfill({status:200,body:"Registration portal"}));
      await explore.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      assert.equal(await explore.evaluate(el=>el===document.activeElement),true);
      assert.equal(await explore.evaluate(el=>getComputedStyle(el).outlineColor),"rgb(6, 255, 103)");
      const [keyboardTab]=await Promise.all([page.waitForEvent("popup"),page.keyboard.press("Enter")]);
      await keyboardTab.waitForLoadState();
      assert.equal(keyboardTab.url(),"https://events.yess.ieee-link.org/");
      await keyboardTab.close();
      const [clickTab]=await Promise.all([page.waitForEvent("popup"),explore.click()]);
      await clickTab.waitForLoadState();
      assert.equal(clickTab.url(),"https://events.yess.ieee-link.org/");
      assert.equal(page.url(),base+"/events/");
      await clickTab.close();
    }
    if (width===1280 && process.env.TIMELINE_PREVIEW) {
      await buttons.first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(900);
      await page.screenshot({path:"tmp/events-timeline-preview.png"});
    }
    await buttons.first().click();
    const modal=page.getByRole("dialog",{name:"Poster preview"});
    await modal.waitFor();
    assert.equal(await modal.getByRole("button",{name:"Close poster preview"}).evaluate(el=>el===document.activeElement),true);
    const before=await modal.locator("img").getAttribute("src");
    await page.keyboard.press("ArrowRight");
    assert.notEqual(await modal.locator("img").getAttribute("src"),before);
    await page.keyboard.press("ArrowLeft");
    assert.equal(await modal.locator("img").getAttribute("src"),before);
    await page.keyboard.press("Escape");
    await modal.waitFor({state:"hidden"});
    assert.equal(await buttons.first().evaluate(el=>el===document.activeElement),true);
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight/2));
    await page.waitForFunction(()=>{
      const fill=document.querySelector(".timeline-progress");
      return fill && new DOMMatrix(getComputedStyle(fill).transform).d>.2;
    });
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:"instant"}));
    await page.waitForFunction(()=>{
      const fill=document.querySelector(".timeline-progress");
      if (!fill) return false;
      const transform=getComputedStyle(fill).transform;
      return transform==="none" || new DOMMatrix(transform).d>.999;
    });
    const end=await page.locator(".timeline-end-node").boundingBox();
    const action=await page.locator(".timeline-explore").boundingBox();
    assert.ok(Math.abs(end.x+end.width/2-(action.x+action.width/2))<2);
    assert.ok(Math.abs(end.y+end.height/2-action.y)<12);
    const connector=await page.locator(width<768 ? ".timeline-mobile-link" : ".timeline-track").boundingBox();
    assert.ok(Math.abs(connector.y+connector.height-action.y)<2);
    await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
    await page.waitForFunction(()=>{
      const fill=document.querySelector(".timeline-progress");
      return fill && new DOMMatrix(getComputedStyle(fill).transform).d<.01;
    });
    await page.getByRole("button",{name:"Open navigation"}).click();
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("link",{name:"Home",exact:true}).click();
    await page.waitForURL(base+"/#top");
    await page.goBack();
    await buttons.first().waitFor();
    assert.equal(await buttons.count(),entries.length);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  const reduced=await browser.newPage({viewport:{width:360,height:800},reducedMotion:"reduce"});
  await reduced.goto(base+"/events/");
  await reduced.locator(".timeline-poster").first().waitFor();
  assert.equal(await reduced.locator("html.lenis").count(),0);
  assert.equal(await reduced.locator(".timeline-drift").first().evaluate(el=>getComputedStyle(el).transform),"none");
  await reduced.close();
  const navigation=await browser.newPage();
  await navigation.goto(base+"/?intro=0");
  await navigation.evaluate(()=>document.querySelector('a[href="./events/"]')?.click());
  await navigation.waitForURL("**/events/");
  await navigation.locator(".timeline-action").waitFor();
  await navigation.getByRole("button",{name:"Open navigation"}).click();
  assert.equal(await navigation.getByRole("navigation",{name:"Main navigation"}).isVisible(),true);
  await navigation.getByRole("button",{name:"Close navigation"}).click();
  await navigation.close();
  if (process.env.TIMELINE_PROFILE) {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
    const cdp=await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
    await page.goto(base+"/events/");
    await page.locator(".timeline-action").waitFor();
    const fps=await page.evaluate(()=>new Promise(resolve=>{
      let start=0,last=0;const intervals=[];
      function frame(t) {
        if (!start) start=t;
        if (last) intervals.push(t-last);
        last=t;
        window.scrollTo({top:Math.min(document.documentElement.scrollHeight-innerHeight,(t-start)*2),behavior:"instant"});
        if (t-start<4000) requestAnimationFrame(frame);
        else resolve(Math.round(1000*intervals.length/intervals.reduce((a,b)=>a+b,0)));
      }
      requestAnimationFrame(frame);
    }));
    console.log(`390px, 4× CPU scrolling: ${fps} fps (headless Edge).`);
    await page.close();
  }
  for (const [value,expected] of [
    ["https://example.com/register","https://example.com/register"],
    ["javascript:alert(1)","https://events.yess.ieee-link.org"],
    ["http://","https://events.yess.ieee-link.org"],
  ]) {
    const configured=await createServer({server:{host:"127.0.0.1",port:4194,strictPort:true},
      define:{"import.meta.env.NEXT_PUBLIC_REGISTRATION_URL":JSON.stringify(value)}});
    try {
      await configured.listen();
      const page=await browser.newPage();
      await page.goto("http://127.0.0.1:4194/events/");
      const link=page.getByRole("link",{name:/Explore more/});
      await link.waitFor();
      assert.equal(await link.getAttribute("href"),expected);
      await page.close();
    } finally { await configured.close(); }
  }
  console.log("Timeline desktop, mobile, lightbox, navigation and reduced-motion checks passed.");
} finally { await browser.close(); await server.close(); }
