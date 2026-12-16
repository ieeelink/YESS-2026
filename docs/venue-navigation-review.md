# Venue navigation review

The current revision updates the fixed-step router and stacked floor viewer. It adds no venue assignments.
The C Ground landing is a schematic because no complete plan was supplied. Confirm the C and F exterior stair alignment on site.
Outdoor walkway centerlines are schematic. Confirm the traced OAT approach on site.

## Files changed in this revision

- `src/venues/types.ts`, `src/venues/graph.ts`, `src/venues/routing/route.ts`
- `src/venues/app.ts`, `src/venues/map-view.ts`, `src/venues/render-floor.ts`, `src/venues/render-campus.ts`, `src/venues/venues.css`, `venues/index.html`
- `src/venues/data/campus.json`, `src/venues/data/floors/A-first.json`, `A-second.json`, `C-ground.json`, `F-ground.json`, `F-first.json`
- `scripts/generate-venue-maps.ts`, `scripts/validate-venues.ts`, `scripts/check-venue-ui.mjs`, `scripts/report-venue-navigation.ts`, `tests/venue-v2-routing.test.ts`, `TODO.md`
- Generated `public/venue-maps/v2/` assets, `src/venues/venue-index.generated.json`, `docs/venue-v2-screenshots/` debug images and this report were refreshed.

## Indexed venues by block

| Block | Venues |
| --- | ---: |
| A | 29 |
| B | 73 |
| C | 9 |
| D | 10 |
| E | 7 |
| F | 33 |
| G | 47 |
| H | 27 |
| K | 2 |
| Campus | 1 |

## Unconfirmed edges

| From | To | Type | Reason |
| --- | --- | --- | --- |
| `F-ground-toilet-4` | `door:F-ground-toilet-4` | corridor | The small toilet is printed, but the public access door needs confirmation. |
| `door:F-ground-toilet-4` | `junction:F-ground:dining:931.25,335` | corridor | Its connection to the dining passage needs confirmation. |
| `F-ground:stair:central` | `F-first:stair:north` | stair | The matching stair shaft is unclear across the two sheets. |
| `junction:G-ground:exit-access:282.5,585` | `junction:G-ground:main:300,585` | corridor | The exit-access passage join needs confirmation. |
| `H-basement:stair:entry` | `H-basement-1:stair:east` | stair | The basement stair alignment is unclear. |
| `road:n3` | `road:garden` | road | Confirm the garden access point and walkway. |
| `road:n3` | `road:chapel` | road | Confirm the chapel access point and walkway. |
| `road:n4` | `road:office` | road | Confirm the office access point and walkway. |
| `campus:K:entry` | `road:w4` | road | The campus drawing does not identify a definite K Block entrance. |
| `campus:K:entry` | `K-ground:entry:passage` | passage | Confirm that the K Block passage reaches the campus entrance. |
| `campus:cafeteria` | `road:c2` | road | The cafeteria is printed on the campus map. Confirm its public access point. |

## Nodes without a confirmed route to Main Gate

This audit includes internal graph nodes as well as selectable locations.

| Node | Status | Reason |
| --- | --- | --- |
| `F-ground-toilet-4` | unconfirmed | The public access door for F-ground-toilet-4 is unconfirmed. |
| `door:F-ground-toilet-4` | unconfirmed | The public access door for F-ground-toilet-4 is unconfirmed. |
| `G-105` | unconfirmed | The G Ground exit-access passage join is unconfirmed. |
| `door:G-105` | unconfirmed | The G Ground exit-access passage join is unconfirmed. |
| `junction:G-ground:exit-access:282.5,492.5` | unconfirmed | The G Ground exit-access passage join is unconfirmed. |
| `junction:G-ground:exit-access:282.5,585` | unconfirmed | The G Ground exit-access passage join is unconfirmed. |
| `H-001` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `door:H-001` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `junction:H-basement:entrance-hall:405,497.5` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `H-001(d)` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `door:H-001(d)` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `junction:H-basement:entrance-hall:105,497.5` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `H-001(c)` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `door:H-001(c)` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `junction:H-basement:entrance-hall:205,497.5` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `H-001(b)` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `door:H-001(b)` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `junction:H-basement:entrance-hall:342.5,497.5` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `H-001(a)` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `door:H-001(a)` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `junction:H-basement:entrance-hall:492.5,497.5` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `H-002` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `door:H-002` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `junction:H-basement:entry:727.5,591.25` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `H-003` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `door:H-003` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `junction:H-basement:entry:727.5,652.5` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `H-basement:stair:entry` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `junction:H-basement:entrance-hall:727.5,497.5` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `H-basement:entry:main` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `junction:H-basement:entry:727.5,665` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `junction:H-basement:entry:727.5,520` | unconfirmed | The H Basement to Basement-1 stair alignment is unconfirmed. |
| `K-02` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `door:K-02` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `junction:K-ground:passage:1023.75,277.5` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `K-toilet` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `door:K-toilet` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `junction:K-ground:rear:795,125` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `K-ground:stair:west` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `junction:K-ground:passage:65,277.5` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `K-ground:stair:east` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `junction:K-ground:passage:1125,277.5` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `K-ground:entry:passage` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `junction:K-ground:passage:30,277.5` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `junction:K-ground:passage:795,277.5` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `junction:K-ground:rear:795,250` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `road:garden` | unconfirmed | The garden access walkway is unconfirmed. |
| `road:chapel` | unconfirmed | The chapel access walkway is unconfirmed. |
| `road:office` | unconfirmed | The office access walkway is unconfirmed. |
| `campus:K:entry` | unconfirmed | The K Block campus entrance and passage connection are unconfirmed. |
| `campus:garden` | unconfirmed | The garden access walkway is unconfirmed. |
| `campus:chapel` | unconfirmed | The chapel access walkway is unconfirmed. |
| `campus:office` | unconfirmed | The office access walkway is unconfirmed. |
| `campus:cafeteria` | unconfirmed | The cafeteria public access point is unconfirmed. |

## Excluded printed labels

- `B-second:B-304(b)` — Printed at the east stair beside Pascal Hall without a separately identifiable room boundary.
- `B-second:B-305(a)` — The second occurrence labels the same south-wing room near its door.
- `B-second:B-310(a)` — The second occurrence is in the east lobby without a separately identifiable room boundary.
- `B-second:B-315(a)` — Printed inside the B-305 area without a separately identifiable room boundary.
- `B-second:B-315(b)` — Printed inside the B-305 area without a separately identifiable room boundary.
- `B-second:B-315(d)` — Printed on the B-305 boundary without a separately identifiable room boundary.
- `B-ground:B-104(a)` — Printed at the hall entrance beside the east stair without a separate room boundary.
- `B-ground:B-110` — The second printed occurrence is in the east lobby without a separately identifiable room boundary.
- Additional ambiguous workbook labels and source notes are recorded in [TODO.md](../TODO.md).

## Blockers

Production QR codes require the deployed site URL. See [BLOCKERS.md](../BLOCKERS.md).

## A and B debug screenshots

![A-ground](venue-v2-screenshots/A-ground.png)
![A-first](venue-v2-screenshots/A-first.png)
![A-second](venue-v2-screenshots/A-second.png)
![B-basement](venue-v2-screenshots/B-basement.png)
![B-ground](venue-v2-screenshots/B-ground.png)
![B-first](venue-v2-screenshots/B-first.png)
![B-second](venue-v2-screenshots/B-second.png)
