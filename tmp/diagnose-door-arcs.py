import runpy,json,math,collections
from pathlib import Path
m=runpy.run_path('scripts/measure-venue-plans.py')
from shapely.geometry import Point, Polygon, LineString
doc=m['fitz'].open(m['PDF'])
for floor in ['A-ground','B-ground','B-first','C-first','F-first','G-second','H-ground']:
    f=json.loads((Path('src/venues/data/floors')/(floor+'.json')).read_text())
    n,crop=m['SHEETS'][floor]; page=doc[n-1]; crop=f['planSource']['cropPixels']
    sx,sy=9362/1900,6623/1344
    def cv(p):
        x,y=m['pt'](p,page)
        return (x*sx-crop[0],y*sy-crop[1])
    curves=[]; colors=collections.Counter()
    for dr in page.get_drawings():
        color=tuple(round(x,2) for x in (dr.get('color') or ()))
        for it in dr['items']:
            if it[0]!='c':continue
            a,c,d,b=map(cv,it[1:5]); radius=math.dist(a,b)/math.sqrt(2)
            if 10<radius<180:
                colors[color]+=1
                curves.append((a,b,radius,color))
    print('\n',floor,'curves',len(curves),colors.most_common(5))
    for r in f['rooms'][:8]:
        x,y,w,h=r['box']; pts=r.get('planPoints') or [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]
        p=Polygon(pts); choices=[]
        for a,b,rad,col in curves:
            for u,v in [(a,b),(b,a)]:
                d=p.boundary.distance(Point(u))
                if d<80 and p.boundary.distance(Point(v))>rad*.35:
                    choices.append((round(d),round(rad),col,tuple(round(z) for z in u)))
        print(r['id'],r.get('doorSource'),sorted(choices)[:4])
