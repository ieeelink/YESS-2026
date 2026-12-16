import sys, collections
sys.path.insert(0, 'tmp/venue-tools')
import fitz
doc = fitz.open('docs/maps/A-BLOCK-combined_merged.pdf')
page = doc[int(sys.argv[1])-1]
scale = 1900 / page.rect.width
cx, cy = map(float, sys.argv[2:4])
radius = float(sys.argv[4]) if len(sys.argv)>4 else 130
def point(p):
    q = p * page.rotation_matrix
    return (q.x * scale, q.y * scale)
lines = set()
axis = []
for drawing in page.get_drawings():
    color = tuple(round(x, 2) for x in (drawing.get('color') or ()))
    if color not in [(0,0,1),(1,0,0),(0.87,0.54,0.43)]: continue
    for item in drawing['items']:
        if item[0] != 'l': continue
        a,b = point(item[1]),point(item[2])
        if abs(a[0]-b[0])<0.2 and abs(a[1]-b[1])>1:
            axis.append(('V', (a[0]+b[0])/2, min(a[1],b[1]),max(a[1],b[1]),color))
        if abs(a[1]-b[1])<0.2 and abs(a[0]-b[0])>1:
            axis.append(('H', (a[1]+b[1])/2, min(a[0],b[0]),max(a[0],b[0]),color))
        if abs(a[0]-b[0])<0.15 and abs(a[1]-b[1])>35:
            x=(a[0]+b[0])/2; lo,hi=sorted((a[1],b[1]));
            if abs(x-cx)<radius and lo<cy<hi: lines.add(('V',round(x,1),round(lo,1),round(hi,1),color))
        if abs(a[1]-b[1])<0.15 and abs(a[0]-b[0])>35:
            y=(a[1]+b[1])/2; lo,hi=sorted((a[0],b[0]));
            if abs(y-cy)<radius and lo<cx<hi: lines.add(('H',round(y,1),round(lo,1),round(hi,1),color))
for line in sorted(lines): print(line)
if len(sys.argv)>5:
    for direction in ['V','H']:
        center=cx if direction=='V' else cy
        along=cy if direction=='V' else cx
        bins=collections.defaultdict(float)
        for d,c,lo,hi,col in axis:
            if d!=direction or abs(c-center)>radius: continue
            if col not in [(0,0,1),(1,0,0)]: continue
            overlap=max(0,min(hi,along+35)-max(lo,along-35))
            bins[round(c)] += overlap
        print(direction, sorted(bins.items(),key=lambda x:-x[1])[:30])
