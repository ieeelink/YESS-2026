import "./styles/base.css";
import "./styles/events.css";
import "./styles/venues.css";
import { initSpaNavigation } from "./spa-navigation";
import { venueData } from "./lib/routing/data";
import { findRoute } from "./lib/routing/route";
import { indoorStartOptions } from "./lib/routing/start-options";
import { decorateFloorMap } from "./lib/routing/floor-map";

export function mountVenuesPage() {
  const page = document.querySelector<HTMLElement>("[data-venues-page]");
  if (!page || page.dataset.mounted === "true") return;
  page.dataset.mounted = "true";
  initSpaNavigation();
  const menuButton = page.querySelector<HTMLButtonElement>(".events-nav__menu");
  const menuPanel = page.querySelector<HTMLElement>(".events-menu");
  menuButton?.addEventListener("click", () => {
    if (!menuPanel) return;
    menuPanel.hidden = !menuPanel.hidden;
    menuButton.setAttribute("aria-expanded", String(!menuPanel.hidden));
  });

  const form = page.querySelector<HTMLFormElement>("[data-venue-search]");
  const query = page.querySelector<HTMLInputElement>("#venueQuery");
  const status = page.querySelector<HTMLElement>("#venueStatus");
  const startValue = page.querySelector<HTMLInputElement>("#routeStart");
  const lostValue = page.querySelector<HTMLInputElement>("#lostStart");
  const destinationInput = page.querySelector<HTMLInputElement>("#routeDestination");
  const routeStatus = page.querySelector<HTMLElement>("[data-route-status]");
  const lostButton = page.querySelector<HTMLButtonElement>("[data-lost]");
  const lostPicker = page.querySelector<HTMLElement>("[data-lost-picker]");
  const directions = page.querySelector<HTMLButtonElement>("[data-get-directions]");
  const changeDestination = page.querySelector<HTMLButtonElement>("[data-change-destination]");
  const needLiftInput = page.querySelector<HTMLInputElement>("#needLift");
  const normalized = (value: string) => value.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
  const labelForNode = (id: string) => {
    const node = venueData.nodes.find(item => item.id === id);
    const floor = venueData.floors.find(item => item.id === node?.floorId);
    const building = venueData.buildings.find(item => item.id === node?.buildingId);
    return [building?.shortCode, floor?.label, node?.label].filter(Boolean).join(" · ");
  };
  const shortStartLabel = (node: typeof venueData.nodes[number]) => {
    if (node.type !== "room") return node.label;
    const building = venueData.buildings.find(item => item.id === node.buildingId);
    const number = node.aliases.find(alias => /^[A-Z]-\d{3,4}(?:\([a-z]\))?$/i.test(alias)) ?? node.id;
    return `${number} · ${building?.shortCode ?? node.buildingId} Block`;
  };
  const buildingOrder = ["A", "B", "C", "D", "E", "F", "G", "H", "K"];
  const matchesNode = (node: typeof venueData.nodes[number], raw: string) => {
    const key = normalized(raw);
    if (!key) return true;
    const building = venueData.buildings.find(item => item.id === node.buildingId);
    const floor = venueData.floors.find(item => item.id === node.floorId);
    return [node.id, node.label, ...node.aliases, building?.name ?? "", building?.shortCode ?? "", floor?.label ?? ""]
      .some(value => normalized(value).includes(key));
  };
  const createCombobox = (root: HTMLElement | null, hidden: HTMLInputElement | null) => {
    if (!root || !hidden) return { choose: (_id: string) => false, open: () => undefined };
    const toggle = root.querySelector<HTMLButtonElement>("[data-combo-toggle]")!;
    const panel = root.querySelector<HTMLElement>("[data-combo-panel]")!;
    const input = root.querySelector<HTMLInputElement>("[data-combo-search]")!;
    const list = root.querySelector<HTMLElement>("[data-combo-options]")!;
    if (!hidden.value) toggle.textContent = "Choose a starting point";
    const open = () => {
      panel.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
      render();
      input.focus();
    };
    const close = () => { panel.hidden = true; toggle.setAttribute("aria-expanded", "false"); };
    const choose = (id: string) => {
      const node = venueData.nodes.find(item => item.id === id);
      if (!node) return false;
      hidden.value = node.id;
      toggle.textContent = shortStartLabel(node);
      close();
      return true;
    };
    const option = (node: typeof venueData.nodes[number], label = node.type === "room" ? `${node.aliases.find(alias => /^[A-Z]-\d{3,4}$/i.test(alias)) ?? node.id} · ${node.buildingId} Block` : labelForNode(node.id) || node.label) => {
      const button = document.createElement("button");
      button.type = "button"; button.className = "venues-combobox__option"; button.setAttribute("role", "option");
      button.setAttribute("aria-selected", String(hidden.value === node.id)); button.dataset.nodeId = node.id; button.textContent = label;
      button.addEventListener("click", () => { choose(node.id); if (routeStatus && hidden.id === "routeStart") routeStatus.textContent = `Start set to ${labelForNode(node.id) || node.label}.`; });
      return button;
    };
    const section = (title: string, nodes: typeof venueData.nodes, expanded: boolean, className = "") => {
      const details = document.createElement("details"); details.className = `venues-combobox__group ${className}`.trim(); details.open = expanded;
      const summary = document.createElement("summary"); summary.textContent = title; details.append(summary);
      if (!nodes.length) { const empty = document.createElement("p"); empty.className = "venues-combobox__empty"; empty.textContent = "No start points mapped yet."; details.append(empty); }
      else for (const node of nodes) details.append(option(node));
      return details;
    };
    function render() {
      const query = input.value.trim();
      list.replaceChildren();
      const quick = venueData.quickPicks.flatMap(item => {
        const node = venueData.nodes.find(entry => entry.id === item.id);
        return node && matchesNode(node, query) ? [option(node, item.label)] : [];
      });
      if (quick.length) {
        const quickGroup = document.createElement("section"); quickGroup.className = "venues-combobox__quick";
        const title = document.createElement("h3"); title.textContent = "Key places"; quickGroup.append(title, ...quick); list.append(quickGroup);
      }
      const buildings = [...venueData.buildings].sort((a, b) => buildingOrder.indexOf(a.id) - buildingOrder.indexOf(b.id));
      for (const building of buildings) {
        const block = document.createElement("details"); block.className = "venues-combobox__building";
        const blockNodes = venueData.nodes.filter(node => node.type === "room" && node.buildingId === building.id && node.floorId && matchesNode(node, query));
        const floors = venueData.floors.filter(floor => floor.buildingId === building.id).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
        const blockSummary = document.createElement("summary"); blockSummary.textContent = `${building.shortCode} Block (${building.name})`; block.append(blockSummary);
        if (!blockNodes.length) {
          const entrance = venueData.nodes.find(node => node.id === building.entryNodeIds?.[0] || node.id === building.exitNodeIds?.[0]);
          if (entrance && matchesNode(entrance, query)) block.append(option(entrance, `${building.shortCode} Block entrance`));
        }
        for (const floor of floors) {
          const floorNodes = indoorStartOptions(blockNodes, building.id, floor.id);
          if (!floorNodes.length) continue;
          const floorGroup = section(`${building.shortCode} Block (${building.name}) · ${floor.label}`, floorNodes, Boolean(query));
          floorGroup.classList.add("venues-combobox__floor"); block.append(floorGroup);
        }
        block.open = Boolean(query && blockNodes.length);
        if (blockNodes.length || !query) list.append(block);
      }
      if (!list.querySelector("[role=option]")) { const empty = document.createElement("p"); empty.className = "venues-combobox__empty"; empty.textContent = "No matching campus start points."; list.append(empty); }
    }
    toggle.addEventListener("click", () => panel.hidden ? open() : close());
    input.addEventListener("input", render);
    input.addEventListener("keydown", event => {
      if (event.key === "Escape") { close(); toggle.focus(); }
      if (event.key === "ArrowDown") { event.preventDefault(); list.querySelector<HTMLButtonElement>("[role=option]")?.focus(); }
    });
    list.addEventListener("keydown", event => {
      const buttons = [...list.querySelectorAll<HTMLButtonElement>("[role=option]")];
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === "ArrowDown") { event.preventDefault(); buttons[Math.min(index + 1, buttons.length - 1)]?.focus(); }
      if (event.key === "ArrowUp") { event.preventDefault(); if (index <= 0) input.focus(); else buttons[index - 1]?.focus(); }
      if (event.key === "Escape") { close(); toggle.focus(); }
    });
    root.querySelector<HTMLButtonElement>("[data-outside-pick]")?.addEventListener("click", () => { input.value = ""; open(); });
    render();
    return { choose, open };
  };
  const startCombo = createCombobox(page.querySelector<HTMLElement>("[data-start-picker]"), startValue);
  const lostCombo = createCombobox(page.querySelector<HTMLElement>("[data-lost-picker-combobox]"), lostValue);
  const destinationList = page.querySelector<HTMLElement>("[data-destination-options]");
  const destinationLabel = (venue: typeof venueData.venues[number]) => {
    const node = venueData.nodes.find(item => item.id === venue.nodeId);
    const building = venueData.buildings.find(item => item.id === venue.buildingId);
    if (!building) return `${venue.displayName} · Campus`;
    const roomNumber = node?.type === "room" ? node.aliases.find(alias => /^[A-Z]-\d{3,4}$/i.test(alias)) ?? node.id : venue.displayName;
    return `${roomNumber} · ${building.shortCode} Block`;
  };
  const renderDestinations = () => {
    if (!destinationList || !destinationInput) return;
    const key = normalized(destinationInput.value);
    destinationList.replaceChildren();
    for (const venue of venueData.venues.filter(item => !key || [item.displayName, item.venueId, ...item.aliases, destinationLabel(item)].some(value => normalized(value).includes(key)))) {
      const button = document.createElement("button"); button.type = "button"; button.className = "venues-combobox__option venues-destination__option"; button.dataset.venueId = venue.venueId; button.setAttribute("role", "option");
      const title = document.createElement("span"); title.textContent = destinationLabel(venue); button.append(title);
      const node = venueData.nodes.find(item => item.id === venue.nodeId);
      const secondary = venue.aliases.find(alias => !/^[A-Z]-?\d/i.test(alias)) ?? node?.aliases.find(alias => /hall|lab|auditorium|library|canteen/i.test(alias));
      if (secondary) { const small = document.createElement("small"); small.textContent = secondary; button.append(small); }
      button.addEventListener("click", () => { destinationInput.value = destinationLabel(venue); destinationList.hidden = true; destinationInput.dataset.selectedVenue = venue.venueId; });
      destinationList.append(button);
    }
    destinationList.hidden = false;
  };
  destinationInput?.addEventListener("focus", renderDestinations);
  destinationInput?.addEventListener("input", () => { delete destinationInput.dataset.selectedVenue; renderDestinations(); });
  destinationInput?.addEventListener("keydown", event => { if (event.key === "Escape" && destinationList) destinationList.hidden = true; if (event.key === "ArrowDown") destinationList?.querySelector<HTMLButtonElement>("button")?.focus(); });
  destinationList?.addEventListener("keydown", event => { if (event.key === "Escape") { destinationList.hidden = true; destinationInput?.focus(); } });
  if (destinationInput) destinationInput.disabled = !venueData.venues.length && !venueData.nodes.some(node => node.type === "room");
  if (directions) directions.disabled = !venueData.nodes.length;
  const mapAssetUrl = (file: string) => new URL(`../${file.replace(/^\//, "")}`, location.href);
  const mapTextCache = new Map<string, Promise<string>>();
  const loadMapText = (file: string) => {
    let request = mapTextCache.get(file);
    if (!request) {
      request = fetch(mapAssetUrl(file)).then(response => { if (!response.ok) throw new Error(`Map unavailable: ${file}`); return response.text(); })
        .catch(error => { mapTextCache.delete(file); throw error; });
      mapTextCache.set(file, request);
    }
    return request;
  };
  let activeMap: SVGSVGElement | null = null;
  let activeCanvas: HTMLElement | null = null;
  let initialViewBox: DOMRect | null = null;
  let mapRequest = 0;
  const setViewBox = (box: DOMRectInit) => {
    if (activeMap) activeMap.setAttribute("viewBox", `${box.x ?? 0} ${box.y ?? 0} ${box.width ?? 1} ${box.height ?? 1}`);
  };
  const activateMap = (svg: SVGSVGElement, canvas: HTMLElement) => {
    activeMap = svg; activeCanvas = canvas; svg.dataset.interactiveMap = "true";
    const view = svg.viewBox.baseVal;
    initialViewBox = new DOMRect(view.x, view.y, view.width, view.height);
    const pointers = new Map<number, { x: number; y: number }>();
    let lastPointer: { x: number; y: number } | undefined;
    let pinchDistance = 0;
    const coords = (event: PointerEvent) => ({ x: event.clientX, y: event.clientY });
    svg.addEventListener("wheel", event => {
      event.preventDefault();
      const current = svg.viewBox.baseVal; const factor = event.deltaY < 0 ? .85 : 1.18;
      const width = current.width * factor; const height = current.height * factor; const rect = svg.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width; const py = (event.clientY - rect.top) / rect.height;
      setViewBox({ x: current.x + (current.width - width) * px, y: current.y + (current.height - height) * py, width, height });
    }, { passive: false });
    svg.addEventListener("pointerdown", event => {
      pointers.set(event.pointerId, coords(event)); svg.setPointerCapture(event.pointerId); lastPointer = coords(event);
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchDistance = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    svg.addEventListener("pointermove", event => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, coords(event)); const current = svg.viewBox.baseVal; const rect = svg.getBoundingClientRect();
      if (pointers.size === 1 && lastPointer) {
        const now = coords(event); const dx = now.x - lastPointer.x; const dy = now.y - lastPointer.y;
        setViewBox({ x: current.x - dx / rect.width * current.width, y: current.y - dy / rect.height * current.height, width: current.width, height: current.height }); lastPointer = now;
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]; const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDistance > 0 && distance > 0) {
          const factor = Math.max(.82, Math.min(1.22, pinchDistance / distance)); const width = current.width * factor; const height = current.height * factor;
          const rect = svg.getBoundingClientRect(); const px = ((a.x + b.x) / 2 - rect.left) / rect.width; const py = ((a.y + b.y) / 2 - rect.top) / rect.height;
          setViewBox({ x: current.x + (current.width - width) * px, y: current.y + (current.height - height) * py, width, height });
        }
        pinchDistance = distance;
      }
    });
    const release = (event: PointerEvent) => { pointers.delete(event.pointerId); lastPointer = undefined; pinchDistance = 0; };
    svg.addEventListener("pointerup", release); svg.addEventListener("pointercancel", release);
  };
  page.querySelectorAll<HTMLButtonElement>("[data-map-zoom]").forEach(button => button.addEventListener("click", () => {
    if (!activeMap) return;
    if (button.dataset.mapZoom === "reset" && initialViewBox) { setViewBox(initialViewBox); return; }
    const current = activeMap.viewBox.baseVal; const factor = button.dataset.mapZoom === "in" ? .78 : 1.28;
    const width = current.width * factor; const height = current.height * factor;
    setViewBox({ x: current.x + (current.width - width) / 2, y: current.y + (current.height - height) / 2, width, height });
  }));
  page.querySelector<HTMLButtonElement>("[data-map-fullscreen]")?.addEventListener("click", () => { if (activeCanvas?.requestFullscreen) void activeCanvas.requestFullscreen(); });
  const showFloor = async (floorId: string, routeIds: string[] = [], selectedId?: string, caption = "") => {
    const request = ++mapRequest;
    const floor = venueData.floors.find(item => item.id === floorId);
    const canvas = page.querySelector<HTMLElement>("[data-map-canvas]");
    if (!floor || !canvas) return;
    try {
      const xml = new DOMParser().parseFromString(await loadMapText(`venue-maps/source-schematics/${floor.id}.svg`), "image/svg+xml");
      if (request !== mapRequest || xml.documentElement.localName !== "svg") return;
      const svg = xml.documentElement as unknown as SVGSVGElement;
      const complete = decorateFloorMap(svg, floor.id, venueData.nodes, routeIds, selectedId);
      canvas.classList.remove("is-campus-map");
      canvas.classList.add("is-floor-map");
      canvas.replaceChildren(svg);
      activateMap(svg, canvas);
      const building = venueData.buildings.find(item => item.id === floor.buildingId);
      const selected = venueData.nodes.find(item => item.id === selectedId);
      page.querySelector<HTMLElement>("[data-map-eyebrow]")!.textContent = `${building?.shortCode ?? "CAMPUS"} BLOCK · ${floor.label}`;
      page.querySelector<HTMLElement>("[data-map-title]")!.textContent = selected?.label ?? floor.label;
      page.querySelector<HTMLElement>("[data-map-badge]")!.textContent = routeIds.length ? "Indoor route" : "Room found";
      page.querySelector<HTMLElement>("[data-map-caption]")!.textContent = complete
        ? caption || `${building?.shortCode ?? "Campus"} Block · ${floor.label}. ${selected?.label ?? "Location"} is highlighted.`
        : selectedId ? "This location falls outside the mapped area for this floor." : "Some route points fall outside this floor's mapped area. Only mapped segments are shown.";
      canvas.setAttribute("aria-label", caption || `${floor.label} floor map`);
    } catch {
      if (request === mapRequest && routeStatus) routeStatus.textContent = "The floor map could not be loaded. Please retry.";
    }
  };
  const showRoom = async (node: typeof venueData.nodes[number]) => {
    if (node.floorId) await showFloor(node.floorId, [], node.id);
  };
  const params = new URLSearchParams(location.search);
  if (params.get("debug") === "1") {
    void loadMapText("venue-maps/campus.svg").then(text => {
      const xml = new DOMParser().parseFromString(text, "image/svg+xml"); const svg = xml.documentElement;
      if (svg.localName !== "svg") return;
      const layer = xml.getElementById("campus-route-layer") ?? svg;
      const campusPoint = (node: typeof venueData.nodes[number]) => node.buildingId
        ? node.campusX !== undefined && node.campusY !== undefined ? { x: node.campusX, y: node.campusY } : undefined
        : { x: node.x, y: node.y };
      for (const edge of venueData.edges.filter(item => item.type === "road" || item.type === "passage")) {
        const from = venueData.nodes.find(node => node.id === edge.from); const to = venueData.nodes.find(node => node.id === edge.to);
        if (edge.type === "passage" && from?.buildingId === to?.buildingId && from?.buildingId !== null && from?.floorId !== null && to?.floorId !== null) continue;
        const a = from && campusPoint(from); const b = to && campusPoint(to);
        if (!a || !b) continue;
        const path = xml.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", `M ${a.x} ${a.y} L ${b.x} ${b.y}`); path.setAttribute("class", "venue-debug-edge"); path.setAttribute("data-edge", `${edge.from}>${edge.to}`); layer.append(path);
      }
      for (const node of venueData.nodes.filter(item => item.type === "road" || item.type === "landmark" || item.type === "entrance")) {
        const p = campusPoint(node); if (!p) continue;
        const marker = xml.createElementNS("http://www.w3.org/2000/svg", "circle");
        marker.setAttribute("cx", String(p.x)); marker.setAttribute("cy", String(p.y)); marker.setAttribute("r", "6"); marker.setAttribute("class", "venue-debug-node"); marker.setAttribute("data-node", node.id); marker.setAttribute("aria-label", node.label); layer.append(marker);
      }
      const canvas = page.querySelector<HTMLElement>("[data-map-canvas]");
      if (canvas) { canvas.classList.remove("is-floor-map"); canvas.classList.add("is-campus-map"); canvas.replaceChildren(svg); activateMap(svg as unknown as SVGSVGElement, canvas); }
      const caption = page.querySelector<HTMLElement>("[data-map-caption]");
      if (caption) caption.textContent = "Debug overlay · campus route graph nodes and links are shown in yellow.";
    });
  }
  if (needLiftInput) needLiftInput.checked = params.get("lift") === "1";
  const roomQuery = params.get("q") ?? params.get("to") ?? "";
  if (query && roomQuery) query.value = roomQuery;
  const search = (value: string) => {
    const needle = value.trim().toLocaleLowerCase();
    const key = normalized(needle);
    if (!key) { if (status) status.textContent = "Enter a room number or hall name to search."; return undefined; }
    const venueLabels = (venue: typeof venueData.venues[number]) => [venue.displayName, venue.venueId, ...venue.aliases];
    const foundVenue = venueData.venues.find(venue => [venue.displayName, venue.venueId].some(label => normalized(label) === key))
      ?? venueData.venues.find(venue => venueLabels(venue).some(label => normalized(label) === key))
      ?? venueData.venues.find(venue => venueLabels(venue).some(label => normalized(label).includes(key)));
    const foundNode = venueData.nodes.find(node => normalized(node.id) === key || normalized(node.label) === key)
      ?? venueData.nodes.find(node => [node.label, ...node.aliases].some(label => normalized(label) === key))
      ?? venueData.nodes.find(node => [node.label, ...node.aliases].some(label => normalized(label).includes(key)));
    if (foundVenue && destinationInput) { destinationInput.value = destinationLabel(foundVenue); destinationInput.dataset.selectedVenue = foundVenue.venueId; }
    if (foundNode?.type === "room" && destinationInput) destinationInput.value = foundNode.id;
    if (status) status.textContent = foundVenue ? `${foundVenue.displayName} is indexed.` : foundNode ? `${labelForNode(foundNode.id)} is indexed.` : "No confirmed room or hall matches that search yet.";
    const matchedNode = foundVenue ? venueData.nodes.find(item => item.id === foundVenue.nodeId) : foundNode;
    if (matchedNode) void showRoom(matchedNode);
    return foundVenue ?? foundNode;
  };
  form?.addEventListener("submit", event => { event.preventDefault(); if (query) search(query.value); });
  const selectedDestination = params.get("to");
  if (params.get("from")) {
    const requestedStart = params.get("from")!;
    if (!startCombo.choose(requestedStart) && routeStatus) routeStatus.textContent = `We don't have a confirmed start point for ${requestedStart} yet.`;
  }
  if (selectedDestination) {
    const venue = venueData.venues.find(item => item.venueId === selectedDestination);
    const room = venueData.nodes.find(item => item.id === selectedDestination && item.type === "room");
    if (venue && destinationInput) { destinationInput.value = venue.venueId; destinationInput.dataset.selectedVenue = venue.venueId; destinationInput.readOnly = true; if (changeDestination) changeDestination.hidden = false; }
    else if (room && destinationInput) { destinationInput.value = room.id; destinationInput.dataset.selectedVenue = room.id; void showRoom(room); }
    else search(selectedDestination);
  }
  changeDestination?.addEventListener("click", () => { if (!destinationInput) return; destinationInput.readOnly = false; delete destinationInput.dataset.selectedVenue; destinationInput.value = ""; destinationInput.focus(); changeDestination.hidden = true; });
  const renderLeg = async (route: Extract<ReturnType<typeof findRoute>, { ok: true }>, legIndex: number) => {
    const result = page.querySelector<HTMLElement>("[data-route-result]");
    if (!result) return;
    const request = ++mapRequest;
    const leg = route.legs[legIndex];
    if (leg.kind !== "outdoor" && leg.floorId) {
      const floorNodes = leg.nodeIds.filter(id => venueData.nodes.some(node => node.id === id && node.floorId === leg.floorId));
      void showFloor(leg.floorId, floorNodes, undefined, leg.approximate ? `${leg.instruction} This mapped path is approximate; confirm it on site.` : leg.instruction);
    }
    const canvas = page.querySelector<HTMLElement>("[data-map-canvas]");
    if (canvas && leg.kind === "outdoor") {
      try {
        const xml = new DOMParser().parseFromString(await loadMapText("venue-maps/campus.svg"), "image/svg+xml");
        if (request !== mapRequest) return;
        const svg = xml.documentElement;
        if (svg.localName === "svg") {
          const points = leg.nodeIds.map(id => venueData.nodes.find(node => node.id === id)).filter((node): node is typeof venueData.nodes[number] => Boolean(node)).map(node => ({ x: node.buildingId ? node.campusX : node.x, y: node.buildingId ? node.campusY : node.y })).filter((point): point is { x: number; y: number } => typeof point.x === "number" && typeof point.y === "number" && Number.isFinite(point.x) && Number.isFinite(point.y));
          const pathData = points.map((point, index) => `${index ? "L" : "M"}${point.x} ${point.y}`).join(" ");
          if (pathData) {
            const layer = xml.getElementById("campus-route-layer") ?? xml.getElementById("floor-route-layer") ?? svg;
            const path = xml.createElementNS("http://www.w3.org/2000/svg", "path"); path.setAttribute("d", pathData); path.setAttribute("class", "venue-route-path");
            layer.append(path);
            const start = points[0]; const target = points[points.length - 1];
            const startPin = xml.createElementNS("http://www.w3.org/2000/svg", "circle"); startPin.setAttribute("cx", String(start.x)); startPin.setAttribute("cy", String(start.y)); startPin.setAttribute("r", "8"); startPin.setAttribute("class", "venue-route-start"); layer.append(startPin);
            const pin = xml.createElementNS("http://www.w3.org/2000/svg", "circle"); pin.setAttribute("cx", String(target.x)); pin.setAttribute("cy", String(target.y)); pin.setAttribute("r", "10"); pin.setAttribute("class", "venue-route-pin"); layer.append(pin);
            if (points.length > 1) {
              for (let index = 1; index < points.length; index++) {
                const from = points[index - 1]; const to = points[index];
                const dx = to.x - from.x; const dy = to.y - from.y; const length = Math.hypot(dx, dy);
                if (length < 34) continue;
                const cx = (from.x + to.x) / 2; const cy = (from.y + to.y) / 2; const ux = dx / length; const uy = dy / length;
                const chevron = xml.createElementNS("http://www.w3.org/2000/svg", "path");
                chevron.setAttribute("d", `M ${cx - ux * 8 - uy * 6} ${cy - uy * 8 + ux * 6} L ${cx} ${cy} L ${cx - ux * 8 + uy * 6} ${cy - uy * 8 - ux * 6}`);
                chevron.setAttribute("class", "venue-route-chevron"); layer.append(chevron);
              }
            }
          }
          canvas.classList.remove("is-floor-map");
          canvas.classList.add("is-campus-map");
          canvas.replaceChildren(svg); canvas.setAttribute("aria-label", leg.instruction);
          activateMap(svg as unknown as SVGSVGElement, canvas);
          page.querySelector<HTMLElement>("[data-map-eyebrow]")!.textContent = "CAMPUS OVERVIEW";
          page.querySelector<HTMLElement>("[data-map-title]")!.textContent = "MBCET";
          page.querySelector<HTMLElement>("[data-map-badge]")!.textContent = "Campus route";
          page.querySelector<HTMLElement>("[data-map-caption]")!.textContent = leg.instruction;
        }
      } catch { if (routeStatus) routeStatus.textContent = "The map image could not be loaded. Please retry."; }
    }
    result.innerHTML = `<div class="venues-stepper" role="group" aria-label="Route steps">${route.legs.map((item, index) => `<button type="button" class="${index === legIndex ? "is-active" : ""}" data-leg="${index}" aria-current="${index === legIndex ? "step" : "false"}">${index + 1} · ${item.kind === "outdoor" ? "Campus" : item.connector ? item.connector : venueData.floors.find(floor => floor.id === item.floorId)?.label ?? "Map"}</button>`).join("")}</div><h2>Step ${legIndex + 1} of ${route.legs.length}</h2><p>${leg.instruction}</p><p class="venues-step-count">${route.steps} graph steps</p>`;
    result.querySelectorAll<HTMLButtonElement>("[data-leg]").forEach(button => button.addEventListener("click", () => void renderLeg(route, Number(button.dataset.leg))));
  };
  directions?.addEventListener("click", () => {
    const from = startValue?.value ?? "";
    const input = destinationInput?.dataset.selectedVenue || destinationInput?.value.trim() || "";
    const key = normalized(input);
    const venue = venueData.venues.find(item => item.venueId === input || [item.displayName, ...item.aliases].some(label => normalized(label) === key));
    const room = venueData.nodes.find(item => item.type === "room" && (item.id === input || [item.label, ...item.aliases].some(label => normalized(label) === key)));
    const destination = venue ? venueData.nodes.find(item => item.id === venue.nodeId) : room;
    if (!destination) { if (routeStatus) routeStatus.textContent = "Choose a confirmed destination first."; return; }
    if (!from) { if (routeStatus) routeStatus.textContent = "Choose a confirmed starting point first."; return; }
    const route = findRoute(from, destination.id, venueData.nodes, venueData.edges, Boolean(page.querySelector<HTMLInputElement>("#needLift")?.checked), venueData.buildings);
    if (!route.ok) { if (routeStatus) routeStatus.textContent = route.message; return; }
    if (routeStatus) routeStatus.textContent = route.fallback ? route.notice ?? "Using the building exit fallback." : "Route found.";
    if (route.legs.length) {
      const campusLeg = route.legs.findIndex(leg => leg.kind === "outdoor");
      void renderLeg(route, campusLeg >= 0 ? campusLeg : 0);
    }
    else if (routeStatus) routeStatus.textContent = "You are already at this destination.";
  });
  lostButton?.addEventListener("click", () => { if (!lostPicker) return; lostPicker.hidden = !lostPicker.hidden; lostButton.setAttribute("aria-expanded", String(!lostPicker.hidden)); if (!lostPicker.hidden) lostCombo.open(); });
  page.querySelector<HTMLButtonElement>("[data-use-start]")?.addEventListener("click", () => {
    if (lostValue?.value && startValue) { startCombo.choose(lostValue.value); if (routeStatus) routeStatus.textContent = `Starting point set to ${labelForNode(lostValue.value)}.`; }
  });
}

if (document.querySelector("[data-venues-page]")) mountVenuesPage();
