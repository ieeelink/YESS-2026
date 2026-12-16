import sys
sys.path.insert(0, 'tmp/pdf-tools')
import fitz
page = fitz.open('docs/maps/YESS_Campus_Map_Original_Vector.pdf')[0]
for index, draw in enumerate(page.get_drawings()):
    fill = draw.get('fill')
    if fill and fill[0] > .5 and abs(fill[0] - fill[1]) < .04 and abs(fill[1] - fill[2]) < .04:
        rect = draw['rect']
        area = rect.width * rect.height
        if area > 1200:
            print(index, tuple(round(v, 1) for v in rect), round(area, 1), tuple(round(v, 2) for v in fill), draw['type'], len(draw['items']))
