import type { VenueNode } from "./types";

const NS = "http://www.w3.org/2000/svg";
type Point = { x: number; y: number };

function element<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>) {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  return node;
}

// The navigation schematics, room positions and graph all use PDF coordinates.
// Keep the original viewBox for bounds checks before focusing the viewport.
export function decorateFloorMap(svg: SVGSVGElement, floorId: string, nodes: VenueNode[], routeIds: string[] = [], selectedId?: string) {
  const values = (svg.getAttribute("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
  if (values.length !== 4 || values.some(value => !Number.isFinite(value))) return false;
  const [left, top, width, height] = values;
  const inside = (node: VenueNode | undefined): node is VenueNode => Boolean(node && node.floorId === floorId
    && node.x >= left && node.x <= left + width && node.y >= top && node.y <= top + height);
  const byId = new Map(nodes.map(node => [node.id, node]));
  const route = routeIds.map(id => byId.get(id));
  const selected = byId.get(selectedId ?? "");
  const layer = svg.querySelector<SVGGElement>("#floor-route-layer");
  if (!layer) return false;
  const stroke = Math.max(12, Math.min(24, width / 170));
  const pathParts: string[] = [];
  let connected = false;
  for (const point of route) {
    if (!inside(point)) { connected = false; continue; }
    pathParts.push(`${connected ? "L" : "M"}${point.x} ${point.y}`);
    connected = true;
  }
  if (pathParts.length > 1) {
    const d = pathParts.join(" ");
    for (const [color, lineWidth] of [["#111c2b", stroke * 1.8], ["#60a5fa", stroke]] as const) {
      layer.append(element("path", { d, fill: "none", stroke: color, "stroke-width": String(lineWidth), "stroke-linecap": "round", "stroke-linejoin": "round" }));
    }
    for (const [point, color] of [[route[0], "#60a5fa"], [route[route.length - 1], "#06ff67"]] as const) {
      if (inside(point)) layer.append(element("circle", { cx: String(point.x), cy: String(point.y), r: String(stroke * .95), fill: color, stroke: "#fff", "stroke-width": String(stroke * .35) }));
    }
  }
  if (route.length === 1 && inside(route[0])) {
    const point = route[0];
    layer.append(element("circle", { cx: String(point.x), cy: String(point.y), r: String(stroke), fill: point.type === "stair" || point.type === "lift" ? "#fbbf24" : "#60a5fa", stroke: "#fff", "stroke-width": String(stroke * .35) }));
  }
  if (inside(selected)) {
    const labelWidth = Math.max(95, selected.label.length * 21 + 24);
    layer.append(element("rect", { x: String(selected.x - labelWidth / 2), y: String(selected.y - 26), width: String(labelWidth), height: "52", rx: "5", fill: "#12472f", stroke: "#06ff67", "stroke-width": "5" }));
  }

  const focus: Point[] = route.filter(inside);
  if (!focus.length && inside(selected)) focus.push(selected);
  if (focus.length) {
    const xs = focus.map(p => p.x), ys = focus.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const viewWidth = Math.min(width, Math.max(900, maxX - minX + 300, (maxY - minY + 220) * 1.58));
    const viewHeight = viewWidth / 1.58;
    const clamp = (value: number, start: number, size: number, view: number) => view > size
      ? start + (size - view) / 2 : Math.max(start, Math.min(start + size - view, value));
    const x = clamp((minX + maxX - viewWidth) / 2, left, width, viewWidth);
    const y = clamp((minY + maxY - viewHeight) / 2, top, height, viewHeight);
    svg.setAttribute("viewBox", `${x} ${y} ${viewWidth} ${viewHeight}`);
  }
  return route.every(inside) && (!selectedId || inside(selected));
}
