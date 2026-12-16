import json
import re
import sys
from pathlib import Path
sys.path.insert(0, 'tmp/pdf-tools')
import fitz

data_dir = Path('src/data/venues')
nodes = json.loads((data_dir / 'nodes.json').read_text(encoding='utf-8'))
edges = json.loads((data_dir / 'edges.json').read_text(encoding='utf-8'))
floors = json.loads((data_dir / 'floors.json').read_text(encoding='utf-8'))
pdf = fitz.open('docs/maps/A-BLOCK-combined_merged.pdf')
page_for_floor = {
    'A-ground': 1, 'A-second': 1, 'B-first': 2, 'B-second': 3,
    'B-basement': 4, 'B-ground': 4, 'C-first': 5, 'C-second': 5,
    'D-ground': 6, 'E-ground': 6, 'F-first': 7, 'F-second': 8,
    'F-ground': 9, 'G-first': 10, 'G-ground': 11, 'G-second': 12,
    'G-third': 13, 'H-basement': 14, 'H-basement-1': 15,
    'H-ground': 16, 'K-ground': 17,
}
for floor in floors:
    floor_id = floor['id']
    if any(node['floorId'] == floor_id and node['type'] == 'stair' for node in nodes): continue
    rooms = [node for node in nodes if node['floorId'] == floor_id and node['type'] == 'room']
    if not rooms: continue
    page = pdf[page_for_floor[floor_id] - 1]
    labels = []
    for word in page.get_text('words'):
        if word[4].strip().upper() not in ('UP', 'DN', 'STAIR', 'STAIRS'):
            continue
        rect = fitz.Rect(word[:4]) * page.rotation_matrix
        labels.append(((rect.x0 + rect.x1) / 2, (rect.y0 + rect.y1) / 2))
    center = (sum(n['x'] for n in rooms) / len(rooms), sum(n['y'] for n in rooms) / len(rooms))
    x, y = min(labels, key=lambda p: (p[0] - center[0]) ** 2 + (p[1] - center[1]) ** 2) if labels else center
    block = next(item['buildingId'] for item in floors if item['id'] == floor_id)
    nodes.append({'id': f'{floor_id}-source-stairs', 'type': 'stair', 'buildingId': block, 'floorId': floor_id, 'x': x, 'y': y, 'label': f'{block} Block {floor["label"]} stairs (source plan)', 'aliases': [], 'approximate': not bool(labels)})

connectors = [
    ('A-ground-stairs', 'A2-stair-lobby'),
    ('B-basement-source-stairs', 'B-ground-stairs'),
    ('B-ground-stairs', 'B-first-stairs'), ('B-first-stairs', 'B-second-stairs'),
    ('C-first-stairs', 'C-second-source-stairs'),
    ('F-ground-stairs', 'F-first-stairs'), ('F-first-stairs', 'F-second-source-stairs'),
    ('G-ground-stairs', 'G-first-stairs'), ('G-first-stairs', 'G-second-stairs'), ('G-second-stairs', 'G-third-source-stairs'),
    ('H-basement-stairs', 'H-basement-1-source-stairs'), ('H-basement-1-source-stairs', 'H-ground-stairs'),
]
node_ids = {node['id'] for node in nodes}
for a, b in connectors:
    if a not in node_ids or b not in node_ids: continue
    if any({edge['from'], edge['to']} == {a, b} and edge['type'] == 'stair' for edge in edges): continue
    edges.append({'from': a, 'to': b, 'type': 'stair', 'bidirectional': True, 'approximate': True})

walkway_groups = {}
for floor in floors:
    floor_id = floor['id']
    rooms = [node for node in nodes if node['floorId'] == floor_id and node['type'] == 'room']
    if not rooms: continue
    page = pdf[page_for_floor[floor_id] - 1]
    corridors = []
    for word in page.get_text('words'):
        label = word[4].strip().upper()
        if label not in ('VERANDAH', 'VERANDA', 'PASSAGE', 'CORRIDOR'):
            continue
        rect = fitz.Rect(word[:4]) * page.rotation_matrix
        corridors.append((label, (rect.x0 + rect.x1) / 2, (rect.y0 + rect.y1) / 2))
    if not corridors: continue
    groups = {}
    for room in rooms:
        label, x, y = min(corridors, key=lambda item: (item[1] - room['x']) ** 2 + (item[2] - room['y']) ** 2)
        # Group matching room door stubs along the same printed corridor label.
        group_key = (label, round(y / 60))
        walk_id = f"{room['id']}-walking-path"
        if not any(node['id'] == walk_id for node in nodes):
            nodes.append({'id': walk_id, 'type': 'passage', 'buildingId': room['buildingId'], 'floorId': floor_id, 'x': room['x'], 'y': y, 'label': f'{room["label"]} verandah junction', 'aliases': [], 'approximate': True})
            edges.append({'from': room['id'], 'to': walk_id, 'type': 'verandah' if label.startswith('VERANDA') else 'passage', 'bidirectional': True, 'approximate': True})
        groups.setdefault(group_key, []).append(nodes[-1] if nodes[-1]['id'] == walk_id else next(node for node in nodes if node['id'] == walk_id))
    for group_key, points in groups.items():
        # The drawn corridor's orientation is retained by ordering points on its long axis.
        points.sort(key=lambda item: item['x'])
        for left, right in zip(points, points[1:]):
            if any({edge['from'], edge['to']} == {left['id'], right['id']} for edge in edges): continue
            edges.append({'from': left['id'], 'to': right['id'], 'type': 'verandah' if group_key[0].startswith('VERANDA') else 'passage', 'bidirectional': True, 'approximate': True})

adjacency = {node['id']: set() for node in nodes}
for edge in edges:
    adjacency[edge['from']].add(edge['to'])
    if edge.get('bidirectional'): adjacency[edge['to']].add(edge['from'])
def reachable():
    found = {'campus-main-gate'}
    queue = ['campus-main-gate']
    while queue:
        current = queue.pop(0)
        for next_id in adjacency[current]:
            if next_id not in found:
                found.add(next_id); queue.append(next_id)
    return found

found = reachable()
added = 0
for room in [node for node in nodes if node['type'] == 'room']:
    walkway = next((node for node in nodes if node['id'] == f"{room['id']}-walking-path"), None)
    if not walkway: continue
    anchors = [node for node in nodes if node.get('floorId') == room.get('floorId') and node['buildingId'] == room['buildingId'] and node['type'] not in ('room', 'passage') and node['id'] in found]
    anchors += [node for node in nodes if node.get('floorId') == room.get('floorId') and node['buildingId'] == room['buildingId'] and node['type'] == 'passage' and node['id'] in found and node['id'] != walkway['id']]
    if not anchors: continue
    anchor = min(anchors, key=lambda node: (node['x'] - walkway['x']) ** 2 + (node['y'] - walkway['y']) ** 2)
    if not any(walkway['id'] in (edge['from'], edge['to']) and anchor['id'] in (edge['from'], edge['to']) for edge in edges):
        edges.append({'from': walkway['id'], 'to': anchor['id'], 'type': 'verandah', 'bidirectional': True, 'approximate': True})
        adjacency[walkway['id']].add(anchor['id']); adjacency[anchor['id']].add(walkway['id'])
found = reachable()
for room in [node for node in nodes if node['type'] == 'room' and node['id'] not in found]:
    anchors = [node for node in nodes if node.get('floorId') == room.get('floorId') and node['buildingId'] == room['buildingId'] and node['type'] != 'room' and node['id'] in found]
    if not anchors: continue
    anchor = min(anchors, key=lambda node: (node['x'] - room['x']) ** 2 + (node['y'] - room['y']) ** 2)
    edges.append({'from': room['id'], 'to': anchor['id'], 'type': 'verandah' if anchor['type'] == 'passage' else 'corridor', 'bidirectional': True, 'approximate': True})
    adjacency[room['id']].add(anchor['id']); adjacency[anchor['id']].add(room['id']); found.add(room['id']); added += 1

(data_dir / 'nodes.json').write_text(json.dumps(nodes, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
(data_dir / 'edges.json').write_text(json.dumps(edges, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
print(f'Added {sum(1 for n in nodes if n["type"] == "stair" and "source-stairs" in n["id"])} source stair anchors and {added} approximate room-to-corridor links.')
print('Still unreachable from the main gate:', ', '.join(node['id'] for node in nodes if node['id'] not in reachable()))
