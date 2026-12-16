import runpy,json,math
from pathlib import Path
m=runpy.run_path('scripts/measure-venue-plans.py')
from shapely.geometry import Point, Polygon, LineString
doc=m['fitz'].open(m['PDF'])
def pts(r):
    x,y,w,h=r['box']
    return r.get('planPoints') or [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]
for floor in ['A-ground','B-ground','B-first','C-first','F-first','G-second','H-ground']:
    f=json.loads((Path('src/venues/data/floors')/(floor+'.json')).read_text())
    n,crop=m['SHEETS'][floor]; page=doc[n-1]; crop=f['planSource']['cropPixels']
    def cv(p):
        x,y=m['pt'](p,page); return (x*9362/1900-crop[0],y*6623/1344-crop[1])
    arcs=[]
    for dr in page.get_drawings():
        col=tuple(round(x,2) for x in (dr.get('color') or ()))
        if col not in [(1,0,0),(.87,.54,.43),(1,1,.5),(1,.62,.5),(1,0,1),(1,.5,0)]: continue
        for it in dr['items']:
            if it[0]!='c':continue
            a,c,d,b=map(cv,it[1:5]); rad=math.dist(a,b)/math.sqrt(2)
            if 15<rad<123 and LineString([a,b]).distance(Point(c))>rad*.08: arcs.append((a,b,rad))
    walk=[Polygon(pts(c)) for c in f['corridors']]
    counts=[0,0,0]; examples=[]
    for r in f['rooms']+f['facilities']:
        if r.get('labelOnly') or r.get('sharedWith'):continue
        ps=pts(r); edges=[LineString([a,b]) for a,b in zip(ps,ps[1:]+ps[:1])]
        matches=[]
        for a,b,rad in arcs:
            for p,q in [(a,b),(b,a)]:
                for e in edges:
                    pp=e.interpolate(e.project(Point(p))); qq=e.interpolate(e.project(Point(q)))
                    d=Point(p).distance(pp); d2=Point(q).distance(qq); d3=pp.distance(qq)
                    if d>48 or not .50*math.dist(p,q)<d2<.90*math.dist(p,q) or not .50*math.dist(p,q)<d3<.90*math.dist(p,q): continue
                    mid=Point((pp.x+qq.x)/2,(pp.y+qq.y)/2); gap=min(c.distance(mid) for c in walk)
                    if gap<=40:matches.append((d,gap,mid.x,mid.y))
        for i,(tol,gap) in enumerate([(16,12),(32,24),(48,40)]):
            if any(a<=tol and b<=gap for a,b,_,_ in matches):counts[i]+=1
        if r.get('doorSource')=='wall-midpoint' and matches: examples.append((r['id'],tuple(round(x) for x in min(matches))))
    print(floor,counts,'new',examples[:8])
