# Campus map source

The campus schematic uses `MAP-IEEE_STEM_WORKSHOP_2026_V3_cropped.pdf` in this folder. Coordinates in `src/venues/data/campus.json` use the PDF page width scaled to 1,000 units, with the origin at the top left.

The road polylines trace the black dotted centerlines. Short links at junctions and the marked stair approaches connect stretches where the printed centerline breaks. The block outlines follow the plan's building outlines. The displayed schematic omits the drawing's CAD detail.

The two “Way to B-Block (Thejus)” labels and “Way to Dept. of Civil” are recorded in `wayfinding`. The Civil walkway connects H and G to the nearby road through the steps drawn on the plan. Other block approaches use the steps or access areas shown near the building edges. Their links to the existing indoor entry nodes follow the existing floor data. The PDF does not establish every doorway-to-floor correspondence, so those links should be checked on site. K's approach and the second F approach remain unconfirmed and are not shown as entrances.

Run `npm run test:venues` and `npm run validate:venues` after changing the campus data. Run `npm run maps:venues` to regenerate the public SVG.
