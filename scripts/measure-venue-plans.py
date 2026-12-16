"""Measure plan shapes against the 200 dpi source. Requires PyMuPDF and Pillow.

The preview coordinates below identify floor sheets in the rotated PDF. Wall
measurements use PDF strokes as a ruler; the crops and grids are for review.
Only explicitly labelled rooms are candidates. Review overrides live beside this
script in plan-measurements.json.
"""
import json, math, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tmp/venue-tools'))
import fitz
from PIL import Image, ImageDraw, ImageFont

Image.MAX_IMAGE_PIXELS = None
PDF = ROOT / 'docs/maps/A-BLOCK-combined_merged.pdf'
WORK = ROOT / 'tmp/pdfs/venue-plans-200'
# Coordinates on a 1900-pixel-wide rendering of the rotated sheet.
SHEETS = {
    'A-second': (1, (60, 360, 1650, 655)), 'A-ground': (1, (60, 810, 1840, 1110)),
    'B-first': (2, (190, 290, 1630, 1090)), 'B-second': (3, (230, 370, 1680, 1175)),
    'B-ground': (4, (250, 270, 1695, 975)), 'B-basement': (4, (205, 1015, 1675, 1245)),
    'C-second': (5, (395, 235, 1445, 725)), 'C-first': (5, (395, 750, 1505, 1235)),
    'E-ground': (6, (160, 335, 1765, 695)), 'D-ground': (6, (160, 765, 1765, 1120)),
    'F-first': (7, (385, 235, 1425, 1200)), 'F-second': (8, (390, 310, 1425, 1190)),
    'F-ground': (9, (270, 380, 1600, 1200)), 'G-first': (10, (260, 270, 1570, 1190)),
    'G-ground': (11, (375, 310, 1500, 1250)), 'G-second': (12, (215, 320, 1530, 1185)),
    'G-third': (13, (330, 330, 1490, 1170)), 'H-basement': (14, (570, 320, 1200, 1160)),
    'H-basement-1': (15, (145, 680, 1455, 1245)), 'H-ground': (16, (70, 405, 1745, 1060)),
    'K-ground': (17, (95, 445, 1825, 995)),
}
CODE = re.compile(r'^(?:[A-Z]-\d{3}(?:\([a-z]\)|[A-Z]\d*|[a-z])?|A0307)$', re.I)
TOILET = re.compile(r'\b(?:TOILET|TOILETS|W\s*C|LADIES|FEMALE|GENTS|MALE|WASHROOM)\b', re.I)

def bounds(r, page):
    q = r * page.rotation_matrix
    s = 1900 / page.rect.width
    return tuple(v*s for v in q)

def pt(p, page):
    q = p * page.rotation_matrix
    s = 1900 / page.rect.width
    return q.x*s, q.y*s

def inside(r, b):
    return b[0] <= (r[0]+r[2])/2 <= b[2] and b[1] <= (r[1]+r[3])/2 <= b[3]

def read_page(page, drawings=None):
    words = [(w[4], bounds(fitz.Rect(w[:4]), page)) for w in page.get_text('words')]
    lines = []
    for drawing in drawings if drawings is not None else page.get_drawings():
        color = tuple(round(c, 2) for c in (drawing.get('color') or ()))
        if color not in ((0, 0, 1), (1, 0, 0), (.87, .54, .43)): continue
        for item in drawing['items']:
            if item[0] != 'l': continue
            a,b = pt(item[1], page), pt(item[2], page)
            if abs(a[0]-b[0]) < .15 and abs(a[1]-b[1]) >= 8:
                lines.append(('v', (a[0]+b[0])/2, min(a[1],b[1]), max(a[1],b[1]), color))
            if abs(a[1]-b[1]) < .15 and abs(a[0]-b[0]) >= 8:
                lines.append(('h', (a[1]+b[1])/2, min(a[0],b[0]), max(a[0],b[0]), color))
    return words, lines

def measure(word, lines, crop):
    x0,y0,x1,y1 = word
    cx,cy = (x0+x1)/2,(y0+y1)/2
    def side(axis, sign):
        center, along = (cx,cy) if axis=='v' else (cy,cx)
        low,high = (x0,x1) if axis=='v' else (y0,y1)
        grouped={}
        for direction, pos, lo, hi, color in lines:
            if direction != axis or (pos-center)*sign <= 0: continue
            if sign < 0 and pos > low-1 or sign > 0 and pos < high+1: continue
            distance=abs(pos-center)
            if distance > 350: continue
            support=max(0,min(hi,along+35)-max(lo,along-35))
            if not support: continue
            key=(round(pos*2)/2,color)
            grouped[key]=grouped.get(key,0)+support
        choices=[]
        for (pos,color),support in grouped.items():
            if support < 13: continue
            penalty=0 if color==(0,0,1) else 22 if color==(1,0,0) else 30
            choices.append((abs(pos-center)+penalty,pos))
        if not choices: return None
        return min(choices)[1]
    l,r,t,b = side('v',-1),side('v',1),side('h',-1),side('h',1)
    if None in (l,r,t,b) or not (crop[0]<=l<r<=crop[2] and crop[1]<=t<b<=crop[3]): return None
    return [l,t,r,b]

def main():
    doc=fitz.open(PDF)
    out=WORK/'review'; out.mkdir(parents=True,exist_ok=True)
    page_cache={}
    results={}
    for floor,(number,crop) in SHEETS.items():
        if len(sys.argv)>1 and floor not in sys.argv[1:]: continue
        page=doc[number-1]
        if number not in page_cache: page_cache[number]=read_page(page)
        words,lines=page_cache[number]
        sx,sy=9362/1900,6623/1344
        crop_px=(round(crop[0]*sx),round(crop[1]*sy),round(crop[2]*sx),round(crop[3]*sy))
        with Image.open(WORK/f'page-{number:02}.png') as im:
            sheet=im.crop(crop_px).convert('RGB')
        sheet.save(out/f'{floor}-plan.png')
        grid=sheet.copy(); draw=ImageDraw.Draw(grid,'RGBA')
        font=ImageFont.truetype('arial.ttf', 22)
        for x in range(0,grid.width,50):
            draw.line((x,0,x,grid.height),fill=(10,90,200,85 if x%250==0 else 30),width=2 if x%250==0 else 1)
            draw.text((x+2,2 if x%100 else 25),str(x),font=font,fill=(0,70,180,230))
        for y in range(0,grid.height,50):
            draw.line((0,y,grid.width,y),fill=(10,90,200,85 if y%250==0 else 30),width=2 if y%250==0 else 1)
            draw.text((2 if y%100 else 52,y+2),str(y),font=font,fill=(0,70,180,230))
        grid.save(out/f'{floor}-grid.png')
        grid.thumbnail((1800,1200)); grid.save(out/f'{floor}-grid-preview.png')
        items=[]
        for label,rect in words:
            if not inside(rect,crop): continue
            if CODE.fullmatch(label):
                items.append({'label':label,'word':rect,'box':measure(rect,lines,crop)})
        results[floor]={'page':number,'crop':crop_px,'items':items,
            'words':[(s,tuple(round(v,2) for v in r)) for s,r in words if inside(r,crop)]}
        print(floor, len(items), 'measured',sum(bool(x['box']) for x in items))
    (out/'measurements.json').write_text(json.dumps(results,indent=2),encoding='utf8')

if __name__=='__main__': main()
