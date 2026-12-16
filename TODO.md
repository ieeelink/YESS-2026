# Venue map review

The editable sources are `src/venues/data/campus.json` and
`src/venues/data/floors/*.json`. Generated SVGs and the venue index are rebuilt by
`npm run maps:venues`. Coordinates are schematic and have no distance scale.

## Connections to verify on site

These are all graph edges marked `confirmed: false`. They are excluded from
directions. The debug overlay shows them in red.

| From | To | Reason |
| --- | --- | --- |
| F-ground-toilet-4 | door:F-ground-toilet-4 | The small toilet is printed, but the public access door needs confirmation. |
| door:F-ground-toilet-4 | junction:F-ground:dining:931.25,335 | Its connection to the dining passage needs confirmation. |
| F-ground:stair:central | F-first:stair:north | The matching stair shaft is unclear across the two sheets. |
| junction:G-ground:exit-access:282.5,585 | junction:G-ground:main:300,585 | The exit-access passage join needs confirmation. |
| H-basement:stair:entry | H-basement-1:stair:east | The basement stair alignment is unclear. |
| road:n3 | road:garden | Confirm the garden access point and walkway. |
| road:n3 | road:chapel | Confirm the chapel access point and walkway. |
| road:n4 | road:office | Confirm the office access point and walkway. |
| campus:K:entry | road:w4 | The campus drawing does not identify a definite K Block entrance. |
| campus:K:entry | K-ground:entry:passage | Confirm that the K Block passage reaches the campus entrance. |
| campus:cafeteria | road:c2 | The cafeteria is printed on the campus map. Confirm its public access point. |

## Labels and source ambiguities

| Label | Reason |
| --- | --- |
| B Second, B-304(b) | Printed at the east stair beside Pascal Hall without a separate room boundary. |
| B Second, second B-305(a) | Repeats the same south-wing room at its door. |
| B Second, second B-310(a) | Printed in the east lobby without a separate room boundary. |
| B Second, B-315(a) | Printed inside the B-305 area without a separate boundary. |
| B Second, B-315(b) | Printed inside the B-305 area without a separate boundary. |
| B Second, B-315(d) | Printed on the B-305 boundary without a separate room. |
| B Ground, B-104(a) | Printed at the hall entrance beside the east stair without a separate room. |
| B Ground, second B-110 | Printed in the east lobby without a separate room boundary. |
| F Ground, Kitchen, Pantry, Store | Service spaces are printed. Public access routes are not established. |
| Senetos / Senetoos Hall, A-204 | No A First Floor plan is supplied. The landing has no invented rooms. |
| Faraday / Faradey Hall, B-04 | The workbook label has no identifiable room on the supplied plans. |
| A304 | Both A-304(a) and A-304(b) exist. The workbook must specify the suffix. |
| B-304 | The workbook does not identify a suffix. |
| CAD Lab | B-306 and G-208 share this alias. The workbook must identify the room. |

The B Second drawing places B-306 beside the male toilet label. The Schedule
also associates CAD Lab with B-306. Verify the intended lab entrance and
number before treating the plan's toilet area as a lab.

Both A-104 rooms are retained with distinct IDs and the same printed label.
The printed A0307 is stored as A-307 with A0307 as an alias. B Basement
retains the printed A-002 through A-005 labels, with B-prefixed internal IDs.

G Second labels passages to the Mechanical and Main blocks. Their matching
floor endpoints are not identified on the supplied plans, so no cross-block
edges have been added for those passages. A First is a stair-only landing.

The campus drawing shows the C Block approach and the OAT steps. C's first
floor shows a west down staircase. The ground connection is represented by a
stair landing schematic because no C Ground floor plan was supplied. F's
first-floor plan shows the auditorium main-entry steps. Confirm the alignment
of these exterior stair approaches on site before printing directions.

## Operations

- Edit `data/Program_Events.xlsx` locally. `npm run dev` watches it, and
  `npm run sync:events` also runs manually. Predev and prebuild sync automatically.
- The event poster and editorial presentation remain tied to the existing
  published cards. Workbook membership and the poster flag control their
  visibility. New events without an existing presentation need a poster and
  presentation before they can appear as a card.
- Review `src/data/sync-report.md` for unresolved venues, time slots and
  overlaps. Generated JSON and reports are overwritten by the sync script.
- Live remote syncing is disabled. This is a static Vite site without a
  production server runtime. Local edits require a rebuild for deployment.
- Set `CONFIG.SITE_URL` in `src/content/config.ts` before running
  `npm run qr:venues` for production QR codes. `npm run qr:preview` writes
  clearly marked local-only examples under `tmp/venue-qr-preview`.

<!-- venue-plan-review:start -->
## Washrooms awaiting classification

Set the kind in `src/venues/data/washrooms.json` after checking the plan or consulting the organisers. The CSV is generated by `npm run report:venues`.

- A · A-ground · A-110 · nearest A-108
- A · A-ground · A-ground-toilet-1 · nearest A-102
- A · A-ground · A-ground-toilet-2 · nearest A-101
- A · A-ground · A-ground-toilet-3 · nearest A-103
- A · A-ground · A-ground-toilet-4 · nearest A-105A1
- A · A-second · A-309 · nearest A-307
- A · A-second · A-310 · nearest Cooler
- A · A-second · A-second-toilet-1 · nearest A-302
- A · A-second · A-second-toilet-3 · nearest Vice Principal
- B · B-first · B-206 · nearest B-208
- B · B-first · B-first-toilet-1 · nearest B-200
- B · B-first · B-first-toilet-2 · nearest B-200(a)
- B · B-first · B-first-toilet-3 · nearest B-211
- B · B-first · B-first-toilet-4 · nearest B-210
- B · B-ground · B-110 · nearest B-110a
- B · B-ground · B-ground-toilet-1 · nearest B-111
- B · B-ground · B-ground-toilet-3 · nearest B-100
- B · B-second · B-306 · nearest B-308
- B · B-second · B-second-toilet-1 · nearest B-311
- B · B-second · B-second-toilet-2 · nearest B-310
- B · B-second · B-second-toilet-3 · nearest B-300
- B · B-second · B-second-toilet-4 · nearest B-300(a)
- C · C-first · C-first-toilet · nearest C-204
- D · D-ground · D-toilet · nearest Welding
- E · E-ground · E-toilet · nearest Power Systems Lab
- F · F-first · F-first-toilet-1 · nearest Green Room
- F · F-first · F-first-toilet-2 · nearest Green Room
- F · F-first · F-first-toilet-3 · nearest F-103
- F · F-ground · F-ground-toilet-1 · nearest F-003
- F · F-ground · F-ground-toilet-2 · nearest F-003
- F · F-ground · F-ground-toilet-3 · nearest F-002
- F · F-ground · F-ground-toilet-4 · nearest Room
- F · F-second · F-second-toilet · nearest F-204
- G · G-first · G-first-toilet-1 · nearest G-210
- G · G-first · G-first-toilet-2 · nearest G-214
- G · G-first · G-first-toilet-7 · nearest G-204(b)
- G · G-first · G-first-toilet-8 · nearest G-204(a)
- G · G-ground · G-ground-toilet-0 · nearest G-106(a)
- G · G-second · G-302 · nearest G-301
- G · G-second · G-303 · nearest G-301
- G · G-second · G-second-toilet-1 · nearest G-310
- G · G-second · G-second-toilet-2 · nearest G-314
- G · G-second · G-second-toilet-5 · nearest G-301
- G · G-third · G-third-toilet-1 · nearest G-410
- G · G-third · G-third-toilet-2 · nearest G-414
- H · H-basement · H-basement-toilet · nearest H-001(c)
- H · H-basement · H-basement-wc · nearest H-003
- H · H-basement-1 · H-basement-1-toilet-1 · nearest H-304
- H · H-basement-1 · H-basement-1-toilet-2 · nearest H-303
- H · H-basement-1 · H-basement-1-toilet-4 · nearest H-310
- H · H-basement-1 · H-basement-1-toilet-6 · nearest H-310
- H · H-ground · H-ground-toilet · nearest H-102
- H · H-ground · H-ground-wc-1 · nearest H-104
- H · H-ground · H-ground-wc-2 · nearest H-105
- K · K-ground · K-toilet · nearest K-02

## Door points placed at wall midpoints

These points need an opening check. Coordinates are pixels in the floor crop. Access through an adjoining room is listed where used.

- A-ground · A-106 · (1785, 746)
- A-ground · A-104 · (2377, 746)
- A-ground · A-104-2 · (3132, 746)
- A-ground · A-102 · (3598, 635.12)
- A-ground · A-107 · (6714, 746)
- A-ground · A-109 · (7405, 746)
- A-ground · A-101A · (8164, 704.7)
- A-ground · A-106A · (8721, 698.96)
- A-ground · A-ground-toilet-1 · (3528, 259) via A-102
- A-ground · A-ground-toilet-2 · (4257.16, 271) via A-101
- A-ground · A-ground-toilet-3 · (4774.5, 246) via A-103
- A-ground · A-ground-accessible · (7410.25, 443) via A-109
- A-ground · A-ground-toilet-4 · (8087.07, 544)
- A-second · A-second-cooler · (256, 845.5)
- A-second · A-second-toilet-1 · (3598, 134.5)
- A-second · A-second-toilet-3 · (3647, 965)
- B-basement · B-A-004 · (2836, 567.5)
- B-basement · B-basement-iedc · (6427, 598.5)
- B-basement · B-basement-male · (545, 522.31)
- B-basement · B-basement-female · (6682, 522.31)
- B-first · B-213 · (765, 1643)
- B-first · B-211 · (542, 2039.5)
- B-first · B-217 · (1381.5, 3006)
- B-first · B-210 · (6573, 2039.5)
- B-first · B-208 · (6365, 2314)
- B-first · B-first-toilet-1 · (3891.72, 3499) via B-200(a)
- B-first · B-first-toilet-2 · (4276, 3499) via B-200(a)
- B-first · B-first-toilet-3 · (296, 1760.12) via B-211
- B-first · B-first-toilet-4 · (6830, 1760.12) via B-210
- B-ground · B-113 · (644.04, 1151)
- B-ground · B-117 · (1372, 2510)
- B-ground · B-109 · (643.53, 1839)
- B-ground · B-112 · (6345, 480)
- B-ground · B-108 · (6343, 1839)
- B-ground · B-ground-toilet-1 · (310, 1156.65) via B-113
- B-ground · B-ground-toilet-3 · (4318.8, 3010) via B-103
- B-second · B-311(a) · (554, 1652.5)
- B-second · B-311 · (558, 2162)
- B-second · B-315 · (988, 2100)
- B-second · B-315-2 · (988, 1760)
- B-second · B-317 · (1394.5, 3006)
- B-second · B-305 · (1767, 3213)
- B-second · B-300 · (3521, 3440)
- B-second · B-second-toilet-1 · (345, 1987.45) via B-311
- B-second · B-second-toilet-2 · (6790, 1987.75) via B-310
- B-second · B-second-toilet-3 · (3765, 3582.5) via B-300
- B-second · B-second-toilet-4 · (4292, 3499) via B-300(a)
- C-first · C-204 · (1114, 1589)
- C-first · C-itms · (1417, 820)
- C-first · C-203 · (2166, 820)
- C-first · C-202 · (3328, 820)
- C-first · C-201 · (4099.84, 820)
- C-first · C-first-toilet · (183.5, 838)
- D-ground · D-welding · (897, 1319)
- D-ground · D-smithy · (1755, 1319)
- D-ground · D-foundry · (2592, 1319)
- D-ground · D-carpentry · (3427, 1319)
- D-ground · D-staff · (4286, 1319)
- D-ground · D-superintendent · (4286, 475.2) via D-staff
- D-ground · D-fittings · (5125, 1319)
- D-ground · D-sheet-metal · (5573, 1319)
- D-ground · D-store · (5980, 1319)
- D-ground · D-07 · (7706, 1319)
- D-ground · D-toilet · (485, 1504)
- E-ground · E-power-systems-lab · (1755, 1319)
- E-ground · E-digital-lab · (3427, 1319)
- E-ground · E-staff · (4286, 1102.25)
- E-ground · E-superintendent · (4286, 386) via E-store
- E-ground · E-store · (4507, 892)
- E-ground · E-drives-lab · (5980, 1319)
- E-ground · E-11 · (7706, 1319)
- E-ground · E-toilet · (485, 1503.5)
- F-first · F-green-room-west · (605, 527)
- F-first · F-green-room-east · (1772.5, 527)
- F-first · F-100 · (2291, 1279.42)
- F-first · F-109 · (2750.5, 1187)
- F-first · F-108A · (3519, 1187)
- F-first · F-108 · (3909.5, 1187)
- F-first · F-107 · (4276.5, 1187)
- F-first · F-106 · (5009, 1267.96)
- F-first · F-105 · (4630, 1352)
- F-first · F-104 · (4252, 2878)
- F-first · F-103 · (4642, 3870)
- F-first · F-102 · (4157.84, 3847)
- F-first · F-101 · (3679, 3847)
- F-first · F-registration · (2559, 3856)
- F-first · F-first-toilet-1 · (858, 232) via F-green-room-west
- F-first · F-first-toilet-2 · (1530.5, 232) via F-green-room-east
- F-first · F-first-toilet-3 · (4917, 3870)
- F-ground · F-003 · (1108.5, 2262)
- F-ground · F-kitchen · (4623, 613.5) via F-001
- F-ground · F-pantry · (4998.5, 1166) via F-kitchen
- F-ground · F-store · (5374, 1466.82) via F-pantry
- F-ground · F-work-area · (5857, 613.5) via F-kitchen
- F-ground · F-room · (5857, 1372) via F-store
- F-ground · F-001 · (1256, 2262)
- F-ground · F-002 · (1273, 2582)
- F-ground · F-dining-hall · (4082.15, 2561)
- F-ground · F-ground-toilet-1 · (1249, 196.5) via F-001
- F-ground · F-ground-toilet-2 · (1249, 580.92) via F-003
- F-ground · F-ground-toilet-3 · (1117, 3301)
- F-ground · F-ground-toilet-4 · (6097, 1429.5) via F-room
- F-second · F-211 · (2576, 451.5)
- F-second · F-210 · (3535, 727)
- F-second · F-209 · (3925, 727)
- F-second · F-208 · (4569, 727)
- F-second · F-207 · (4266, 837.01)
- F-second · F-206 · (4266, 1306)
- F-second · F-205 · (4267, 2419)
- F-second · F-204 · (4449, 3308.04)
- F-second · F-201 · (2574, 3715.5)
- F-second · F-202 · (4096, 3411)
- F-second · F-203 · (4186.5, 3411)
- F-second · F-second-toilet · (4827, 3294) via F-204
- G-first · G-214 · (148, 1251)
- G-first · G-213 · (936, 1360)
- G-first · G-212 · (1380, 1148)
- G-first · G-211 · (2493, 635)
- G-first · G-210 · (2528, 1244.43)
- G-first · G-206 · (2312, 1927)
- G-first · G-205 · (2312, 2264)
- G-first · G-207 · (2520, 1605)
- G-first · G-208 · (2520, 2057)
- G-first · G-201 · (4315, 2954)
- G-first · G-204(b) · (2520, 3179)
- G-first · G-204(a) · (3193.5, 3179)
- G-first · G-203 · (3875, 3173)
- G-first · G-202 · (4780, 3179)
- G-first · G-first-toilet-1 · (2536.1, 734.8)
- G-first · G-first-toilet-2 · (207.34, 1214.72) via G-214
- G-first · G-first-toilet-3 · (2312, 1485.5)
- G-first · G-first-toilet-4 · (2537, 1493)
- G-first · G-first-toilet-5 · (4769.8, 2748) via G-201
- G-first · G-first-toilet-6 · (5218, 2653.66)
- G-first · G-first-toilet-7 · (2367, 3179)
- G-first · G-first-toilet-8 · (3637.52, 3835) via G-203
- G-ground · G-106(a) · (85, 1140.5)
- G-ground · G-106 · (443, 1483)
- G-ground · G-107 · (1709.5, 879)
- G-ground · G-107(a) · (2329.6, 700.2)
- G-ground · G-104(a) · (2170, 2159.5)
- G-ground · G-104(b) · (3012, 2807)
- G-ground · G-101 · (4186.5, 2815)
- G-ground · G-103(a) · (2382, 3011)
- G-ground · G-103 · (3030, 3011)
- G-ground · G-102 · (4505, 3011)
- G-ground · G-105 · (1255, 1678) · access unconfirmed
- G-ground · G-ground-toilet-0 · (279.32, 1351.44)
- G-ground · G-ground-toilet-2 · (4612.5, 2808)
- G-ground · G-ground-toilet-3 · (4825.5, 2808)
- G-second · G-314 · (405.14, 1631.18)
- G-second · G-313 · (951.5, 1372)
- G-second · G-312 · (1395, 1162.5)
- G-second · G-311 · (1614.38, 1053.19)
- G-second · G-310 · (2508, 1257.55)
- G-second · G-307 · (2299, 1947.5)
- G-second · G-306 · (1953, 2966)
- G-second · G-308 · (2506, 2293)
- G-second · G-309 · (2851.5, 2966)
- G-second · G-301 · (4541, 2949)
- G-second · G-305 · (2963.5, 3173)
- G-second · G-304 · (4762, 3173)
- G-second · G-second-toilet-1 · (2577.5, 729.5) · access unconfirmed
- G-second · G-second-toilet-2 · (82.4, 1184.8)
- G-second · G-second-toilet-3 · (2299, 1489.5)
- G-second · G-second-toilet-4 · (2504, 1497)
- G-second · G-302 · (4950.5, 2856) · access unconfirmed
- G-second · G-303 · (5199, 2678)
- G-second · G-second-toilet-5 · (4774.84, 2705) via G-301
- G-third · G-414 · (325.87, 1651.92)
- G-third · G-413 · (1173, 1252)
- G-third · G-412 · (1173, 1252)
- G-third · G-411 · (2493, 641)
- G-third · G-410 · (2508, 1378.49)
- G-third · G-407 · (2295, 1608)
- G-third · G-406 · (2291, 2977)
- G-third · G-408 · (2514, 1608)
- G-third · G-409 · (3191, 2977)
- G-third · G-third-toilet-1 · (2532.42, 764)
- G-third · G-third-toilet-2 · (64.5, 1168)
- G-third · G-third-toilet-3 · (2293, 1495.5)
- G-third · G-third-toilet-4 · (2514, 1495.5)
- H-basement-1 · H-304 · (514, 833)
- H-basement-1 · H-302(a) · (1411, 103)
- H-basement-1 · H-302(b) · (962.5, 833)
- H-basement-1 · H-303 · (291.5, 1076)
- H-basement-1 · H-301(b) · (861.5, 1076)
- H-basement-1 · H-301(a) · (1308, 1076)
- H-basement-1 · H-306 · (1748, 921.34)
- H-basement-1 · H-307 · (2775, 346)
- H-basement-1 · H-308 · (3332, 346)
- H-basement-1 · H-309 · (3661, 346)
- H-basement-1 · H-310 · (4620.5, 592)
- H-basement-1 · H-311 · (5499.5, 346)
- H-basement-1 · H-305 · (1821.5, 1922)
- H-basement-1 · H-basement-1-toilet-1 · (138.5, 296) via H-304
- H-basement-1 · H-basement-1-toilet-2 · (138.5, 1577) via H-303
- H-basement-1 · H-basement-1-toilet-3 · (1749.5, 2236) via H-305
- H-basement-1 · H-basement-1-wc-1 · (1848, 2290.5) via H-basement-1-toilet-3
- H-basement-1 · H-basement-1-wc-2 · (1848, 2403.5) via H-basement-1-toilet-3
- H-basement-1 · H-basement-1-wc-3 · (1848, 2520.5) via H-basement-1-toilet-3
- H-basement-1 · H-basement-1-wc-4 · (1848, 2650.5) via H-basement-1-toilet-3
- H-basement-1 · H-basement-1-toilet-4 · (4500.5, 838) via H-310
- H-basement-1 · H-basement-1-toilet-5 · (4583, 407.5)
- H-basement-1 · H-basement-1-toilet-6 · (4583, 530.5)
- H-basement · H-001 · (2148, 2562.88)
- H-basement · H-001(d) · (309.5, 2665)
- H-basement · H-001(c) · (659, 2671)
- H-basement · H-001(b) · (1311.5, 2665)
- H-basement · H-001(a) · (1690, 2665)
- H-basement · H-002 · (2654.92, 3682)
- H-basement · H-003 · (2661.96, 3836)
- H-basement · H-basement-toilet · (832.46, 2803) via H-001(c)
- H-basement · H-basement-wc · (2820, 3765.5)
- H-ground · H-101 · (3908, 1298)
- H-ground · H-102 · (6696, 1298)
- H-ground · H-103 · (1330, 2281.5)
- H-ground · H-104 · (1994.5, 2374)
- H-ground · H-105 · (1819, 2959)
- H-ground · H-C-003 · (7026.5, 419)
- H-ground · H-C-004 · (7392, 1236.95)
- H-ground · H-ground-toilet · (4874.96, 813) via H-102
- H-ground · H-ground-wc-1 · (2108, 2640) via H-104
- H-ground · H-ground-wc-2 · (2046, 2816.5) via H-105
- K-ground · K-02 · (7939, 2197)
- K-ground · K-toilet · (3975, 232.5) · access unconfirmed

## Plan access requiring confirmation

- G-ground · G-105 · no confirmed connection to a walking surface
- G-second · G-second-toilet-1 · no confirmed connection to a walking surface
- G-second · G-302 · no confirmed connection to a walking surface
- K-ground · K-toilet · no confirmed connection to a walking surface

## Walkway connections awaiting verification

The measured walking surfaces do not establish a path around the intervening room for these segments.

- A-ground · door:A-105A2 → junction:A-ground:annex-east:8325,703
- A-ground · door:A-ground-accessible → door:A-109
- A-ground · junction:A-ground:annex:8014,840 → junction:A-ground:annex-east:8014,703
- A-ground · junction:A-ground:annex:8021,840 → junction:A-ground:stair:annex:access:8092.5,756
- A-ground · junction:A-ground:annex-east:8164,703 → junction:A-ground:annex-east:8325,703
- A-ground · junction:A-ground:annex-east:8325,703 → junction:A-ground:annex-east:8721,703
- A-ground · junction:A-ground:annex:7779,840 → junction:A-ground:annex:8014,840
- A-ground · junction:A-ground:annex:8014,840 → junction:A-ground:annex:8021,840
- B-basement · door:B-A-002 → junction:B-basement:lobby:3501,448
- B-basement · B-basement:stair:centre → junction:B-basement:stair:centre:access:3362.5,570
- B-basement · junction:B-basement:lobby:3501,572 → junction:B-basement:stair:centre:access:3362.5,572
- B-basement · junction:B-basement:lobby:3501,342 → junction:B-basement:lobby:3501,448
- B-basement · junction:B-basement:lobby:3501,448 → junction:B-basement:lobby:3501,572
- B-basement · junction:B-basement:stair:centre:access:3362.5,570 → junction:B-basement:stair:centre:access:3362.5,572
- B-first · door:B-first-toilet-1 → door:B-200(a)
- B-ground · door:B-ground-toilet-3 → door:B-103
- B-second · junction:B-second:east:6260,1870 → junction:B-second:east-lobby:6373,1870
- B-second · junction:B-second:east-lobby:6373,1870 → junction:B-second:east-lobby:6373,1888
- F-first · door:F-105 → junction:F-first:north:4630,1269
- F-first · junction:F-first:north:4276.5,1269 → junction:F-first:north:4630,1269
- F-first · junction:F-first:north:4630,1269 → junction:F-first:north:5009,1269
- F-ground · door:F-ground-toilet-1 → door:F-001
- F-second · door:F-208 → junction:F-second:north:4569,833
- F-second · junction:F-second:north:4266,833 → junction:F-second:north:4569,833
- G-first · door:G-first-toilet-8 → door:G-203
- G-second · door:G-second-toilet-2 → junction:G-second:stair:wing:access:74.5,1192.5
- G-second · G-second:stair:wing → junction:G-second:stair:wing:access:227.869,1399.097
- G-second · junction:G-second:stair:wing:access:74.5,1192.5 → junction:G-second:stair:wing:access:227.869,1399.097
- G-second · junction:G-second:stair:wing:access:227.869,1399.097 → junction:G-second:stair:wing:access:401.928,1633.565
- G-third · G-third:stair:wing → junction:G-third:stair:wing:access:184.093,1388.951
- G-third · junction:G-third:stair:wing:access:74,1182.5 → junction:G-third:stair:wing:access:184.093,1388.951
- G-third · junction:G-third:stair:wing:access:184.093,1388.951 → junction:G-third:stair:wing:access:324.667,1652.562
<!-- venue-plan-review:end -->
