import sys, json, base64
from pathlib import Path
sys.path.insert(0,'tmp/pdf-tools')
import fitz
doc=fitz.open('docs/maps/A-BLOCK-combined_merged.pdf')
out=Path('public/venue-maps'); data=Path('src/data/venues')
spec={'D-ground':5,'E-ground':5,'H-ground':15,'H-basement':13,'H-basement-1':14,'K-ground':16}
for floor,index in spec.items():
    page=doc[index]
    matrix=fitz.Matrix(.65,.65)
    pix=page.get_pixmap(matrix=matrix,alpha=False)
    png=f'{floor}-source.png'; pix.save(out/png)
    image_data=base64.b64encode((out/png).read_bytes()).decode('ascii')
    width,height=page.rect.width,page.rect.height
    svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" aria-label="Source floor plan">
  <defs><filter id="dark-plan" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0" result="gray"/><feComponentTransfer in="gray"><feFuncR type="table" tableValues="0.08 0.60"/><feFuncG type="table" tableValues="0.12 0.70"/><feFuncB type="table" tableValues="0.18 0.82"/></feComponentTransfer></filter></defs>
  <image href="data:image/png;base64,{image_data}" width="{width}" height="{height}" preserveAspectRatio="none" filter="url(#dark-plan)"/>
  <g id="floor-route-layer" aria-label="Highlighted indoor route"/>
</svg>'''
    (out/f'{floor}.svg').write_text(svg,encoding='utf8')
floors=json.loads((data/'floors.json').read_text(encoding='utf8'))
for floor in floors:
    if floor['id'] in spec: floor['svgFile']=f"venue-maps/{floor['id']}.svg"
(data/'floors.json').write_text(json.dumps(floors,indent=2)+'\n',encoding='utf8')
nodes=json.loads((data/'nodes.json').read_text(encoding='utf8'))
targets={'D-07':5,'E-11':5,'H-101':15,'H-102':15,'H-103':15,'H-104':15,'H-105':15,'H-002':13,'H-003':13,'K-02':16}
for node in nodes:
    if node['id'] not in targets: continue
    page=doc[targets[node['id']]]
    key=node['id']
    found=[w for w in page.get_text('words') if w[4].replace(' ','').upper()==key.upper()]
    if found:
        box=fitz.Rect(found[0][:4])*page.rotation_matrix
        node['x']=round((box.x0+box.x1)/2,2);node['y']=round((box.y0+box.y1)/2,2)
        print(node['id'],node['x'],node['y'])
(data/'nodes.json').write_text(json.dumps(nodes,indent=2)+'\n',encoding='utf8')
