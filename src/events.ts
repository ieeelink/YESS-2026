import "./styles/base.css";
import "./styles/events-timeline.css";
import type { Root } from "react-dom/client";
import { initSpaNavigation } from "./spa-navigation";

let root: Root | undefined;
let listeners: AbortController | undefined;
let frame=0;

export function unmountEventsPage() {
  listeners?.abort();
  cancelAnimationFrame(frame);
  root?.unmount();
  root=undefined;
  listeners=undefined;
}

export function mountEventsPage() {
  const page=document.querySelector<HTMLElement>("[data-events-page]");
  const mount=page?.querySelector<HTMLElement>("[data-timeline-root]");
  if (!page || !mount || listeners) return;
  initSpaNavigation();
  listeners=new AbortController();
  const signal=listeners.signal;
  const options={signal:listeners.signal};
  const menu=page.querySelector<HTMLButtonElement>(".events-nav__menu");
  const panel=page.querySelector<HTMLElement>(".events-menu");
  const close=()=>{
    if (!menu || !panel) return;
    panel.hidden=true;
    menu.setAttribute("aria-expanded","false");
    menu.setAttribute("aria-label","Open navigation");
  };
  menu?.addEventListener("click",()=>{
    if (!panel) return;
    if (!panel.hidden) { close(); return; }
    panel.hidden=false;
    menu.setAttribute("aria-expanded","true");
    menu.setAttribute("aria-label","Close navigation");
  },options);
  panel?.addEventListener("click",e=>{if (e.target instanceof Element && e.target.closest("a")) close();},options);
  page.addEventListener("keydown",e=>{
    if (e.key==="Escape" && panel && !panel.hidden) {close();menu?.focus();}
  },options);
  // Let the static headline paint before loading the timeline's animation code.
  frame=requestAnimationFrame(()=>{
    frame=requestAnimationFrame(()=>{
      void import("./events-timeline-mount").then(({mountTimeline})=>{
        if (!signal.aborted && mount.isConnected) root=mountTimeline(mount);
      }).catch(error=>console.error("Could not load the event timeline.",error));
    });
  });
}

if (document.querySelector("[data-events-page]")) mountEventsPage();
