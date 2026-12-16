# Floor-plan verification report

The source is `docs/maps/A-BLOCK-combined_merged.pdf`. The 17 sheets contain 21 floor plans. A Ground and A Second, and B Ground and B Basement, were cropped separately. The source provides no A First or C Ground drawing, so those floors have no displayed plan. Their existing graph-only landing records remain.

Each linked comparison uses the 200 dpi crop. The overlay places the generated drawing at 50% opacity over the source. Numbered 50-pixel grids were used to measure the source crops. Shapes use the crop coordinate system and are snapped to source strokes where possible.

## Reviewed floors and corrections

| Floor | Findings and corrections | Comparisons |
| --- | --- | --- |
| A Ground | Corrected the stepped A-102/A-103 walls, annex rooms and stair footprints. Kept the porch and lobby separate. | [Side by side](A-ground-side-by-side.png) · [Overlay](A-ground-overlay.png) |
| A Second | Corrected stair cutouts, the lobby and the A-302/A-301 corners. Removed an unsupported extra toilet outline. | [Side by side](A-second-side-by-side.png) · [Overlay](A-second-overlay.png) |
| B Ground | Extended B-117 east of the verandah column, corrected B-111/B-115 and their STAFF RM labels, and added the lobby and small B-113/B-111 toilet. Corrected B-107 at the stair corner. Open space between the wings stays blank. | [Side by side](B-ground-side-by-side.png) · [Overlay](B-ground-overlay.png) |
| B First | Corrected B-200(a), the washroom corners and the stair rectangles. The central terrace remains separate from the surrounding open space. | [Side by side](B-first-side-by-side.png) · [Overlay](B-first-overlay.png) |
| B Second | Corrected the B-300/B-300(a) shared-wall cutouts and the B-311/B-315 subdivisions. Kept the printed suffix labels without adding unsupported room outlines. | [Side by side](B-second-side-by-side.png) · [Overlay](B-second-overlay.png) |
| B Basement | Measured the parking, IEDC, lobby and labelled male/female washrooms. Kept the gap between the two wings empty. | [Side by side](B-basement-side-by-side.png) · [Overlay](B-basement-overlay.png) |
| C First | Traced the curved C-204 end and the service-room cutouts. Added DINING, STORE and SERVER/UPS at the printed locations and corrected the SOFTWARE LAB suffixes. | [Side by side](C-first-side-by-side.png) · [Overlay](C-first-overlay.png) |
| C Second | Corrected the room divisions and both stair footprints. The unlabelled curved forecourt remains unfilled. | [Side by side](C-second-side-by-side.png) · [Overlay](C-second-overlay.png) |
| D Ground | Measured the workshop bays, staff and superintendent areas, and passage. Removed invented room divisions within the labelled bays. | [Side by side](D-ground-side-by-side.png) · [Overlay](D-ground-overlay.png) |
| E Ground | Corrected the lab, staff, store and superintendent outlines. Left the unlabelled gap beside the store empty. | [Side by side](E-ground-side-by-side.png) · [Overlay](E-ground-overlay.png) |
| F First | Corrected the auditorium/stage, green rooms, stairs and registration desk. Added the CANTEEN BELOW label and the two printed ROOM cubicles; corrected the F-108A cutout. | [Side by side](F-first-side-by-side.png) · [Overlay](F-first-overlay.png) |
| F Ground | Corrected the canteen cutout, kitchen, pantry, store and stair. Split the two printed toilets at the west wall. | [Side by side](F-ground-side-by-side.png) · [Overlay](F-ground-overlay.png) |
| F Second | Corrected the indoor-play and courtyard-below outlines, the east stair and the F-210 changing-room cubicles. Retained the printed balcony labels. | [Side by side](F-second-side-by-side.png) · [Overlay](F-second-overlay.png) |
| G Ground | Traced the angled wing and material-testing passage. Removed the washroom outline wrongly assigned to G-107(a), and corrected the lobby and G-103(a) corner. | [Side by side](G-ground-side-by-side.png) · [Overlay](G-ground-overlay.png) |
| G First | Corrected the angled room edges, lobby, stair and passage junction. Removed an unsupported stage shape and corrected the G-202 label. | [Side by side](G-first-side-by-side.png) · [Overlay](G-first-overlay.png) |
| G Second | Corrected the angled wing, central passage and stage. Added the printed ASST. BURSAR area and PROFESSOR label. The G-302 and adjacent toilet access remain unconfirmed. | [Side by side](G-second-side-by-side.png) · [Overlay](G-second-overlay.png) |
| G Third | Corrected the angled lecture rooms, stair footprints and roof terrace. Kept the separate east passage. | [Side by side](G-third-side-by-side.png) · [Overlay](G-third-overlay.png) |
| H Basement | Corrected the large H-001 outline, small room divisions and entrance hall. Added the printed W/C and corrected the stair footprint. | [Side by side](H-basement-side-by-side.png) · [Overlay](H-basement-overlay.png) |
| H Basement 1 | Corrected H-305 and the stair access. Removed a duplicated toilet outline, rebuilt the four W/C cubicles and used the GENTS label for their shared washroom. Added the balcony and terrace. | [Side by side](H-basement-1-side-by-side.png) · [Overlay](H-basement-1-overlay.png) |
| H Ground | Corrected the west stair and C-003 chamfer. Added the printed SERVER ROOM, CCF FOR STAFF, UPS and PHOTOSTAT areas. Kept the printed C-004 label and curved end. | [Side by side](H-ground-side-by-side.png) · [Overlay](H-ground-overlay.png) |
| K Ground | Kept only the labelled K-02 room, passage, stairs and toilet. Removed no-longer-supported room fills in the open bay. The toilet connection needs checking. | [Side by side](K-ground-side-by-side.png) · [Overlay](K-ground-overlay.png) |

## Removed shapes and remaining checks

Unsupported outlines removed during review included the extra A Second toilet, the G First stage, the incorrectly placed G-107(a) washroom and the duplicate H Basement 1 toilet. Unlabelled bays and gaps are left empty. The G First G-204 label was corrected to the printed G-202.

The [door list in TODO.md](../../TODO.md#door-points-placed-at-wall-midpoints) records 226 midpoint guesses with crop coordinates. These require an opening check. The same file lists unconfirmed access and walking segments. Venue validation currently reports 36 venues that require an unconfirmed link. The source does not establish every connection.

There are 79 printed toilet/WC entries, of which 55 remain unspecified. The [classification CSV](../../washrooms-todo.csv) lists them. Organisers can update `kind` and `source` in `src/venues/data/washrooms.json` after checking the location. Plain TOILET labels remain neutral until classified.

The geometry validator checks source labels, room overlap and bounds. Curved walls are represented by measured polygon segments. The overlays remain the reference for checking the physical fit on site.
