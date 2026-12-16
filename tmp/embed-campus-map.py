import base64,re
from pathlib import Path
svg=Path('public/venue-maps/campus.svg')
png=Path('public/venue-maps/campus-map-original.png')
content=svg.read_text(encoding='utf8')
data=base64.b64encode(png.read_bytes()).decode('ascii')
content=re.sub(r'href="campus-map-original\.png"',f'href="data:image/png;base64,{data}"',content)
svg.write_text(content,encoding='utf8')
print('Embedded the source-map image in campus.svg for reliable in-page rendering.')
