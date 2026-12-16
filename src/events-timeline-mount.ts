import "lenis/dist/lenis.css";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { EventsTimeline } from "./events-timeline";

export function mountTimeline(element:HTMLElement) {
  const root=createRoot(element);
  root.render(createElement(EventsTimeline));
  return root;
}
