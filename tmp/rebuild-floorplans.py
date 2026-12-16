import json
import base64
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from copy import deepcopy
from io import BytesIO
from PIL import Image
sys.path.insert(0, 'tmp/pdf-tools')
import fitz

pdf = fitz.open('docs/maps/A-BLOCK-combined_merged.pdf')
root_dir = Path('.')
data_dir = root_dir / 'src/data/venues'
map_dir = root_dir / 'public/venue-maps'
nodes = json.loads((data_dir / 'nodes.json').read_text(encoding='utf-8'))
edges = json.loads((data_dir / 'edges.json').read_text(encoding='utf-8'))
venues = json.loads((data_dir / 'venues.json').read_text(encoding='utf-8'))
floors = json.loads((data_dir / 'floors.json').read_text(encoding='utf-8'))
buildings = json.loads((data_dir / 'buildings.json').read_text(encoding='utf-8'))
page_for_floor = {
    'A-ground': 1, 'A-second': 1,
    'B-first': 2, 'B-second': 3, 'B-basement': 4, 'B-ground': 4,
    'C-first': 5, 'C-second': 5,
    'D-ground': 6, 'E-ground': 6,
    'F-first': 7, 'F-second': 8, 'F-ground': 9,
    'G-first': 10, 'G-ground': 11, 'G-second': 12, 'G-third': 13,
    'H-basement': 14, 'H-basement-1': 15, 'H-ground': 16,
    'K-ground': 17,
}

def norm(value):
    return re.sub(r'[^A-Z0-9]', '', value.upper())

def room_floor(page_no, code):
    letter = code[0].upper()
    digits = re.search(r'\d+', code)
    number = int(digits.group()) if digits else 0
    by_page = {
        1: {'A': 'A-ground' if number < 200 else 'A-second'},
        2: {'B': 'B-first'}, 3: {'B': 'B-second'},
        4: {'A': 'B-basement', 'B': 'B-ground'},
        5: {'C': 'C-first' if number < 300 else 'C-second'},
        6: {'D': 'D-ground', 'E': 'E-ground'},
        7: {'F': 'F-first'}, 8: {'F': 'F-second'}, 9: {'F': 'F-ground'},
        10: {'G': 'G-first'}, 11: {'G': 'G-ground'}, 12: {'G': 'G-second'},
        13: {'G': 'G-third'}, 14: {'H': 'H-basement'}, 15: {'H': 'H-basement-1'},
        16: {'H': 'H-ground', 'C': 'H-ground'}, 17: {'K': 'K-ground'},
    }
    return by_page.get(page_no, {}).get(letter)

def canonical(code):
    value = code.upper().replace(' ', '')
    if value == 'A0307':
        return 'A-307'
    if '-' not in value:
        value = value[0] + '-' + value[1:]
    return re.sub(r'\(([A-Z])\)', lambda match: f'({match.group(1).lower()})', value)

ET.register_namespace('', 'http://www.w3.org/2000/svg')
ET.register_namespace('xlink', 'http://www.w3.org/1999/xlink')
SVG = '{http://www.w3.org/2000/svg}'

# Put the original vector sheet into a dark, pannable SVG canvas without editing its geometry.
page_words = {}
page_spans = {}
for page_no, page in enumerate(pdf, 1):
    viewbox = '0 0 3370 2384'
    map_svg = ET.Element(f'{SVG}svg', {'viewBox': viewbox, 'role': 'img', 'preserveAspectRatio': 'xMidYMid meet', 'aria-labelledby': 'title desc'})
    ET.SubElement(map_svg, f'{SVG}title', {'id': 'title'}).text = f'Original floor plan sheet {page_no}'
    ET.SubElement(map_svg, f'{SVG}desc', {'id': 'desc'}).text = 'Unaltered architecture from the supplied combined floor-plan PDF. The route and room highlight are vector overlays.'
    style = ET.SubElement(map_svg, f'{SVG}style')
    style.text = '.source-plan{filter:grayscale(1) invert(1) brightness(.78) contrast(1.22)} .venue-route-path{fill:none;stroke:#60a5fa;stroke-width:20;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:20 16;vector-effect:non-scaling-stroke} .venue-route-pin{fill:#06ff67;stroke:#fff;stroke-width:7;vector-effect:non-scaling-stroke} .venue-route-start{fill:#60a5fa;stroke:#fff;stroke-width:7;vector-effect:non-scaling-stroke}'
    pixmap = page.get_pixmap(matrix=fitz.Matrix(0.9, 0.9), alpha=False)
    image = Image.frombytes('RGB', (pixmap.width, pixmap.height), pixmap.samples)
    buffer = BytesIO(); image.save(buffer, format='WEBP', quality=93, method=6)
    data = base64.b64encode(buffer.getvalue()).decode('ascii')
    plan = ET.SubElement(map_svg, f'{SVG}g', {'class': 'source-plan'})
    ET.SubElement(plan, f'{SVG}image', {'x': '0', 'y': '0', 'width': '3370', 'height': '2384', 'preserveAspectRatio': 'none', 'href': f'data:image/webp;base64,{data}'})
    ET.SubElement(map_svg, f'{SVG}g', {'id': 'floor-route-layer', 'aria-label': 'Highlighted indoor route'})
    ET.ElementTree(map_svg).write(map_dir / f'floorplan-page-{page_no:02d}.svg', encoding='utf-8', xml_declaration=True)
    transformed = []
    for word in page.get_text('words'):
        rect = fitz.Rect(word[:4]) * page.rotation_matrix
        transformed.append({'text': word[4], 'x': (rect.x0 + rect.x1) / 2, 'y': (rect.y0 + rect.y1) / 2, 'rect': rect})
    page_words[page_no] = transformed
    spans = []
    for block in page.get_text('dict')['blocks']:
        for line in block.get('lines', []):
            for span in line.get('spans', []):
                rect = fitz.Rect(span['bbox']) * page.rotation_matrix
                spans.append({'text': span['text'], 'x': (rect.x0 + rect.x1) / 2, 'y': (rect.y0 + rect.y1) / 2, 'rect': rect})
    page_spans[page_no] = spans

for floor in floors:
    page_no = page_for_floor.get(floor['id'])
    if page_no:
        floor['svgFile'] = f'venue-maps/floorplan-page-{page_no:02d}.svg'

room_pattern = re.compile(r'(?i)^([A-K]\s*-?\s*\d{2,4}[A-Z]?\d?[A-Z]?(?:\s*\([A-Z]\))?|A\s*0307)$')
extracted = []
for page_no, words in page_words.items():
    word_keys = {norm(word['text']) for word in words if room_pattern.match(word['text'].strip())}
    candidates = list(words)
    candidates.extend(span for span in page_spans[page_no] if room_pattern.match(span['text'].strip()) and norm(span['text']) not in word_keys)
    for word in candidates:
        match = room_pattern.match(word['text'].strip())
        if not match: continue
        raw = re.sub(r'\s+', '', match.group(1).upper())
        code = canonical(raw)
        floor_id = room_floor(page_no, code)
        if not floor_id: continue
        floor = next(item for item in floors if item['id'] == floor_id)
        building_id = floor['buildingId']
        key = (page_no, norm(code))
        occurrence = sum(1 for item in extracted if item['page'] == page_no and norm(item['code']) == norm(code)) + 1
        aliases = []
        if raw == 'A0307': aliases = ['A0307', 'A-0307', 'A-307']
        elif '(' in code:
            compact = code.replace('-', '').replace('(', '').replace(')', '')
            aliases = [compact, code.replace('(', '').replace(')', '')]
        elif code.endswith('A') or code.endswith('B'):
            aliases = [code.replace('-', '')]
        display = code if occurrence == 1 else f'{code} · room {occurrence}'
        if code == 'A-303': aliases += ['Physics Lab', 'Chemistry Lab']
        if code == 'B-104': aliases += ['Shannon Hall', 'Shannon']
        extracted.append({'page': page_no, 'code': code, 'raw': raw, 'floor': floor_id, 'building': building_id, 'x': word['x'], 'y': word['y'], 'aliases': aliases, 'label': display, 'occurrence': occurrence})

def matching_room(code, floor_id):
    code_key = norm(code)
    for node in nodes:
        if node['type'] == 'room' and node['floorId'] == floor_id and norm(node['id']) == code_key:
            return node
    return None

for room in extracted:
    existing = matching_room(room['code'], room['floor']) if room['occurrence'] == 1 else None
    room_id = room['code'] if room['occurrence'] == 1 else f"{room['code']}@{room['floor']}-copy-{room['occurrence']}"
    # A-0307 is printed without a hyphen but is stored canonically as A-307.
    if existing:
        existing['x'] = room['x']; existing['y'] = room['y']; existing['label'] = room['code'];
        existing['aliases'] = list(dict.fromkeys([*existing.get('aliases', []), *room['aliases'], room['raw']]))
        continue
    if any(node['id'] == room_id for node in nodes): continue
    node = {'id': room_id, 'type': 'room', 'buildingId': room['building'], 'floorId': room['floor'], 'x': room['x'], 'y': room['y'], 'label': room['label'], 'aliases': list(dict.fromkeys([*room['aliases'], room['raw']]))}
    if room['page'] == 16 and room['code'] in ('C-003', 'C-004'):
        node['sourceNote'] = 'This C-coded room is drawn on the supplied H Block Ground Floor sheet and is indexed on that sheet as shown.'
    if room['occurrence'] > 1: node['sourceNote'] = f"The source sheet prints {room['code']} more than once; this is occurrence {room['occurrence']}."
    nodes.append(node)
    venues.append({'venueId': room_id, 'displayName': room['label'], 'nodeId': room_id, 'buildingId': room['building'], 'floorId': room['floor'], 'aliases': node['aliases']})

# These named A-ground spaces are called out in the supplied plan and requested as searchable places.
ground_room_words = [word for word in page_words[1] if 1300 < word['y'] < 2200]
ground_center = (sum(item['x'] for item in extracted if item['page'] == 1 and item['floor'] == 'A-ground') / max(1, sum(1 for item in extracted if item['page'] == 1 and item['floor'] == 'A-ground')), 1700)
named_spaces = [('Reception', 'RECEPTION', ['Reception desk']), ('Lobby', 'LOBBY', ['A Block lobby']), ('Porch', 'PORCH', ['A Block porch']), ('Store', 'STORE', ['A store']), ('Staff Toilet', 'STAFF', ['Staff restroom'])]
for display, token, aliases in named_spaces:
    node_id = 'A-' + display.replace(' ', '-')
    if any(item['id'] == node_id for item in nodes): continue
    candidates = [word for word in ground_room_words if word['text'].strip().upper() == token]
    if not candidates: continue
    if token == 'LOBBY': candidates = sorted(candidates, key=lambda word: abs(word['y'] - ground_center[1]))
    word = min(candidates, key=lambda item: (item['x'] - ground_center[0]) ** 2 + (item['y'] - ground_center[1]) ** 2)
    node = {'id': node_id, 'type': 'room', 'buildingId': 'A', 'floorId': 'A-ground', 'x': word['x'], 'y': word['y'], 'label': display, 'aliases': aliases}
    nodes.append(node)
    venues.append({'venueId': node_id, 'displayName': display, 'nodeId': node_id, 'buildingId': 'A', 'floorId': 'A-ground', 'aliases': aliases})

# Move existing rooms to the centers of their printed labels on the original PDF page.
for room in extracted:
    node = matching_room(room['code'], room['floor'])
    if node:
        node['x'] = room['x']; node['y'] = room['y']

# Corridor and connector anchors are moved onto the nearest labeled verandah, lobby or stair
# on their own source sheet. This retains the supplied architectural layout in the map view.
for node in nodes:
    if not node.get('floorId') or node['floorId'] not in page_for_floor: continue
    page_no = page_for_floor[node['floorId']]
    words = page_words[page_no]
    if node['type'] == 'room': continue
    nearby_rooms = []
    for edge in edges:
        neighbor_id = edge['to'] if edge['from'] == node['id'] else edge['from'] if edge['to'] == node['id'] else None
        neighbor = next((item for item in nodes if item['id'] == neighbor_id), None)
        if neighbor and neighbor['type'] == 'room' and neighbor['floorId'] == node['floorId']:
            nearby_rooms.append(neighbor)
    anchor = (sum(item['x'] for item in nearby_rooms) / len(nearby_rooms), sum(item['y'] for item in nearby_rooms) / len(nearby_rooms)) if nearby_rooms else (node['x'], node['y'])
    label = node.get('label', '').upper()
    keys = ['VERANDAH', 'VERANDA'] if any(k in label for k in ('VERANDAH', 'PASSAGE', 'CORRIDOR')) else ['LOBBY'] if 'LOBBY' in label else ['UP', 'DN'] if node['type'] == 'stair' or node['type'] == 'exit' else []
    candidates = [word for word in words if word['text'].strip().upper() in keys]
    if candidates:
        selected = min(candidates, key=lambda word: (word['x'] - anchor[0]) ** 2 + (word['y'] - anchor[1]) ** 2)
        node['x'] = nearby_rooms[0]['x'] if nearby_rooms else selected['x']
        node['y'] = selected['y']

# Attach each newly extracted room to its nearest existing same-floor walkable anchor.
for room in extracted:
    node_id = room['code'] if room['occurrence'] == 1 else f"{room['code']}@{room['floor']}-copy-{room['occurrence']}"
    node = next((item for item in nodes if item['id'] == node_id), None)
    if not node or matching_room(room['code'], room['floor']) is node: continue
    if any(edge['from'] == node_id or edge['to'] == node_id for edge in edges): continue
    walkables = [item for item in nodes if item['buildingId'] == node['buildingId'] and item['floorId'] == node['floorId'] and item['type'] in ('passage', 'junction', 'stair', 'entrance', 'exit')]
    if not walkables: continue
    anchor = min(walkables, key=lambda item: (item['x'] - node['x']) ** 2 + (item['y'] - node['y']) ** 2)
    edges.append({'from': node_id, 'to': anchor['id'], 'type': 'verandah' if anchor['type'] == 'passage' else 'corridor', 'bidirectional': True, 'approximate': True})

nodes.sort(key=lambda item: (item.get('buildingId') or '', item.get('floorId') or '', item['type'], item['label']))
venues_by_node = {item['nodeId']: item for item in venues}
for node in nodes:
    if node['type'] != 'room': continue
    record = venues_by_node.get(node['id'])
    if record:
        record['displayName'] = node['label']; record['buildingId'] = node['buildingId']; record['floorId'] = node['floorId']; record['aliases'] = list(dict.fromkeys([*record.get('aliases', []), *node.get('aliases', [])]))
    else:
        record = {'venueId': node['id'], 'displayName': node['label'], 'nodeId': node['id'], 'buildingId': node['buildingId'], 'floorId': node['floorId'], 'aliases': node.get('aliases', [])}
        venues.append(record); venues_by_node[node['id']] = record

for file_name, value in [('nodes.json', nodes), ('edges.json', edges), ('venues.json', venues), ('floors.json', floors)]:
    (data_dir / file_name).write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
print(f'Extracted {len(extracted)} labeled room instances; indexed {sum(1 for n in nodes if n["type"] == "room")} room nodes and {len(venues)} destinations across {len(floors)} floors.')
