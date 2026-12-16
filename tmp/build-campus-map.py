from base64 import b64encode
from io import BytesIO
from pathlib import Path
import xml.etree.ElementTree as ET
from PIL import Image
import sys
sys.path.insert(0, 'tmp/pdf-tools')
import fitz

page = fitz.open('docs/maps/YESS_Campus_Map_Original_Vector.pdf')[0]
pixmap = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
image = Image.frombytes('RGB', (pixmap.width, pixmap.height), pixmap.samples)
buffer = BytesIO(); image.save(buffer, format='WEBP', quality=94, method=6)
image_data = 'data:image/webp;base64,' + b64encode(buffer.getvalue()).decode('ascii')
ns = 'http://www.w3.org/2000/svg'
ET.register_namespace('', ns)
ET.register_namespace('xlink', 'http://www.w3.org/1999/xlink')
ET.register_namespace('inkscape', 'http://www.inkscape.org/namespaces/inkscape')
root = ET.Element(f'{{{ns}}}svg', {
    'viewBox': '0 0 1448 1339.24', 'role': 'img',
    'aria-labelledby': 'title desc', 'preserveAspectRatio': 'xMidYMid meet'
})
title = ET.SubElement(root, f'{{{ns}}}title', {'id': 'title'})
title.text = 'MBCET campus map traced from the supplied original vector plan'
desc = ET.SubElement(root, f'{{{ns}}}desc', {'id': 'desc'})
desc.text = 'Original campus footprints, roads and landmarks are shown in the supplied plan geometry. Route highlights appear on the road layer.'
# Keep the architectural sheet at its source proportions and put interaction layers above it.
style = ET.SubElement(root, f'{{{ns}}}style')
style.text = '.campus-source-map{filter:grayscale(1) invert(1) brightness(.82) contrast(1.28)} .campus-route-path{fill:none;stroke:#5f9cff;stroke-width:13;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 5px #5f9cff)} .campus-route-chevron{fill:none;stroke:#fff;stroke-width:4;stroke-linecap:round;stroke-linejoin:round} .campus-route-pin{fill:#5f9cff;stroke:#f8fbff;stroke-width:4}'
ET.SubElement(root, f'{{{ns}}}rect', {'width': '1448', 'height': '1339.24', 'fill': '#101720'})
source_group = ET.SubElement(root, f'{{{ns}}}g', {
    'class': 'campus-source-map',
    'transform': 'translate(1448 0) rotate(90)',
    'aria-hidden': 'true'
})
ET.SubElement(source_group, f'{{{ns}}}image', {
    'x': '0', 'y': '0', 'width': '1339.24', 'height': '1448',
    'preserveAspectRatio': 'none', 'href': image_data
})
route_layer = ET.SubElement(root, f'{{{ns}}}g', {'id': 'campus-route-layer', 'aria-label': 'Highlighted campus route'})
payload = ET.tostring(root, encoding='utf-8', xml_declaration=True)
Path('public/venue-maps/campus.svg').write_bytes(payload)
Path('src/assets').mkdir(exist_ok=True)
Path('src/assets/campus-base.svg').write_bytes(payload)
