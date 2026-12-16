"""Generate dark, simplified floor outlines in the source PDF's coordinate system.

Requires PyMuPDF. Run from the repository root. The source sheets and existing
schematics are left untouched; only the separate navigation maps are generated.
"""
import json
import math
import xml.etree.ElementTree as ET
from pathlib import Path

import fitz


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs/maps/A-BLOCK-combined_merged.pdf"
OUTPUT = ROOT / "public/venue-maps/source-schematics"
NODES = json.loads((ROOT / "src/data/venues/nodes.json").read_text(encoding="utf-8"))

# A sheet can contain more than one floor. These bands isolate the drawings,
# excluding the sheet frame, title and the other floor on the same sheet.
SHEETS = {
    "A-second": (1, 640, 1200), "A-ground": (1, 1250, 2250),
    "B-first": (2, 500, 2240), "B-second": (3, 500, 2240),
    "B-ground": (4, 500, 1740), "B-basement": (4, 1740, 2280),
    "C-second": (5, 500, 1380), "C-first": (5, 1430, 2280),
    "E-ground": (6, 500, 1210), "D-ground": (6, 1250, 2240),
    "F-first": (7, 500, 2240), "F-second": (8, 500, 2240),
    "F-ground": (9, 500, 2240), "G-first": (10, 500, 2240),
    "G-ground": (11, 500, 2240), "G-second": (12, 500, 2240),
    "G-third": (13, 500, 2240), "H-basement": (14, 500, 2240),
    "H-basement-1": (15, 500, 2240), "H-ground": (16, 500, 2240),
    "K-ground": (17, 500, 2240),
}
NS = "http://www.w3.org/2000/svg"
ET.register_namespace("", NS)
SVG = "{" + NS + "}"
COLORS = {(1, 0, 0), (0, 0, 1), (1, 0, 1)}


def crosses(a, b, c, d):
    def side(p, q, r):
        return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    return side(a, b, c) * side(a, b, d) < 0 and side(c, d, a) * side(c, d, b) < 0


def make_map(doc, floor_id, page_number, top, bottom):
    page = doc[page_number - 1]
    matrix = page.rotation_matrix
    segments = set()
    for drawing in page.get_drawings():
        color = drawing["color"]
        if not color or tuple(round(v, 2) for v in color) not in COLORS:
            continue
        for item in drawing["items"]:
            if item[0] != "l":
                continue
            a, b = item[1] * matrix, item[2] * matrix
            length = math.hypot(a.x - b.x, a.y - b.y)
            if not 32 <= length <= 2400:
                continue
            if not (120 <= a.x <= 3250 and 120 <= b.x <= 3250
                    and top <= a.y <= bottom and top <= b.y <= bottom):
                continue
            ends = sorted(((round(a.x, 1), round(a.y, 1)), (round(b.x, 1), round(b.y, 1))))
            segments.add(tuple(ends))

    rooms = [n for n in NODES if n.get("floorId") == floor_id and n["type"] == "room"]
    points = [p for segment in segments for p in segment] + [(n["x"], n["y"]) for n in rooms]
    if not points:
        raise ValueError(f"No source geometry for {floor_id}")
    left = math.floor(min(p[0] for p in points) - 45)
    right = math.ceil(max(p[0] for p in points) + 45)
    upper = math.floor(min(p[1] for p in points) - 45)
    lower = math.ceil(max(p[1] for p in points) + 45)
    box = f"{left} {upper} {right-left} {lower-upper}"
    root = ET.Element(SVG + "svg", {"viewBox": box, "role": "img", "aria-label": f"{floor_id} floor plan"})
    ET.SubElement(root, SVG + "title").text = f"{floor_id} floor plan"
    ET.SubElement(root, SVG + "rect", {"x": str(left), "y": str(upper), "width": str(right-left), "height": str(lower-upper), "fill": "#101720"})
    nodes = {n["id"]: n for n in NODES if n.get("floorId") == floor_id}
    edges = json.loads((ROOT / "src/data/venues/edges.json").read_text(encoding="utf-8"))
    walkways = []
    for edge in edges:
        a, b = nodes.get(edge["from"]), nodes.get(edge["to"])
        if not a or not b or edge["type"] not in ("verandah", "corridor", "passage"):
            continue
        if not all("walking-path" in n["id"] and left <= n["x"] <= right and upper <= n["y"] <= lower for n in (a, b)):
            continue
        # A source label can sit away from its corridor. Do not paint a band
        # through an architectural wall when a graph link crosses one.
        start, end = (a["x"], a["y"]), (b["x"], b["y"])
        if any(crosses(start, end, c, d) for c, d in segments):
            continue
        walkways.append(f'M{a["x"]} {a["y"]}L{b["x"]} {b["y"]}')
    if walkways:
        ET.SubElement(root, SVG + "path", {"d": " ".join(walkways), "fill": "none", "stroke": "#293545", "stroke-width": "65", "stroke-linecap": "round"})
    # Only long straight strokes are retained, without the sheet border, labels,
    # dimensions or images. Their positions remain in source coordinates.
    lines = " ".join(f"M{a[0]} {a[1]}L{b[0]} {b[1]}" for a, b in sorted(segments))
    ET.SubElement(root, SVG + "path", {"d": lines, "fill": "none", "stroke": "#64748b", "stroke-width": "4", "stroke-linecap": "round"})
    ET.SubElement(root, SVG + "g", {"id": "floor-route-layer"})
    labels = ET.SubElement(root, SVG + "g", {"fill": "#e6edf7", "font-family": "sans-serif", "font-size": "34", "font-weight": "600", "text-anchor": "middle", "dominant-baseline": "central"})
    used = set()
    for room in rooms:
        position = (round(room["x"]), round(room["y"]))
        if position in used:
            continue  # The source sometimes prints the same room code twice.
        used.add(position)
        ET.SubElement(labels, SVG + "text", {"x": str(room["x"]), "y": str(room["y"]), "fill": "#e6edf7"}).text = room["label"]
    return root


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with fitz.open(SOURCE) as doc:
        for floor_id, (page, top, bottom) in SHEETS.items():
            root = make_map(doc, floor_id, page, top, bottom)
            ET.ElementTree(root).write(OUTPUT / f"{floor_id}.svg", encoding="utf-8", xml_declaration=True)


if __name__ == "__main__":
    main()
