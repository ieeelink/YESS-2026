import { createRoot, type Root } from "react-dom/client";
import "./styles/base.css";
import "./styles/events.css";
import "./styles/schedule.css";
import { SchedulePage } from "./schedule/page";
import { initSpaNavigation } from "./spa-navigation";

let root: Root | undefined;
let listeners: AbortController | undefined;

export function unmountSchedulePage() {
  listeners?.abort();
  root?.unmount();
  root = undefined;
  listeners = undefined;
}

export function mountSchedulePage() {
  const page = document.querySelector<HTMLElement>("[data-schedule-page]");
  const mount = page?.querySelector<HTMLElement>("[data-schedule-root]");
  if (!page || !mount || root) return;
  initSpaNavigation();
  listeners = new AbortController();
  const menu = page.querySelector<HTMLButtonElement>(".events-nav__menu")!;
  const panel = page.querySelector<HTMLElement>(".schedule-menu")!;
  const close = () => {
    panel.hidden = true;
    menu.setAttribute("aria-expanded", "false");
    menu.setAttribute("aria-label", "Open navigation");
  };
  menu.addEventListener("click", () => {
    if (!panel.hidden) { close(); return; }
    panel.hidden = false;
    menu.setAttribute("aria-expanded", "true");
    menu.setAttribute("aria-label", "Close navigation");
  }, { signal: listeners.signal });
  panel.addEventListener("click", e => { if (e.target instanceof Element && e.target.closest("a")) close(); }, { signal: listeners.signal });
  page.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { close(); menu.focus(); } }, { signal: listeners.signal });
  root = createRoot(mount);
  root.render(<SchedulePage/>);
}

mountSchedulePage();
