# Venue map and navigation

## Current state

The `/venues/` page provides a responsive dark map/search UI, a campus schematic, and a digitised A Block Second Floor map. Search for A-304(a) or another clearly labelled room on that floor to open and highlight it. The source plan labels its verandah; the mapped verandah graph supports same-floor routing. The supplied event records still do not assign YESS event venues, so events do not yet have event-specific Get Directions links. Other floors and inter-floor routes await verified map data. The campus overview is illustrative, approximate, not to scale, and not a routing graph; the system makes no distance or time claims.

## Add a confirmed floor and room

1. Digitise the needed source floor plan into `public/venue-maps/<building>-<floor>.svg` and review every room, label and connector against the corresponding PDF page. Preserve the architecture; do not use an SVG transformed from a PDF as a substitute for a reviewable drawing.
2. Set that record's `svgFile` in `src/data/venues/floors.json` to the SVG path.
3. Add room and junction records to `nodes.json`, each with a block-prefixed unique ID, the SVG coordinate system's x/y, floor/building IDs, and confirmed aliases.
4. Add edges to `edges.json` only for verified walkable connections. Use `blocked: true` for a temporarily closed confirmed connection.
5. Add a venue record in `venues.json`; add `venueId` to the matching event in `src/event-data.ts` only after organiser confirmation.

## Connections and accessibility

Represent each floor's passage/corridor/verandah as a node-and-edge graph. Use stair edges between confirmed stair landings and lift edges between confirmed lift landings. Outdoor paths use `road` or `passage`. Edges are bidirectional only when both directions are confirmed. Default routes exclude lifts and prefer stairs; enabling Need lift / step-free excludes stairs and permits lifts with a high cost. Blocked edges never route. The router returns node sequences grouped into floor, connector and outdoor legs; leg step counts count graph edges, not metres or time.

## QR points

Add only physically verified scanner locations to `qr-points.json`. Each point links to an existing graph node; QR links use `/venues?from=<nodeId>`. Set the production domain in `src/content/config.ts` before generating printed codes. The generator refuses dangling QR points.

## Validation and tests

Run `npm run validate:venues`, `npm run test:venues`, and `npm run build`. The validator checks IDs, references, node degrees, venue reachability and mapped floor assets. Search `TODO.md` before adding any disputed label or connection.
