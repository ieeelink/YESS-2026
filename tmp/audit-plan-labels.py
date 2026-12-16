import json,re,runpy,math
from pathlib import Path
ann=runpy.run_path('scripts/plan-annotations.py')
data=json.loads(Path('tmp/pdfs/venue-plans-200/review/measurements.json').read_text(encoding='utf8'))
def inside(p,ps):
    c=False
    for a,b in zip(ps,ps[1:]+ps[:1]):
        if (a[1]>p[1])!=(b[1]>p[1]) and p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]:c=not c
    return c
for floor,rows in ann['ROOMS'].items():
    words=data[floor]['words']
    for row in rows.strip().splitlines():
        id,*coords=row.split()
        if ',' in coords[0]: ps=[tuple(map(float,p.split(','))) for p in coords]
        else:
            x,y,X,Y=map(float,coords);ps=[(x,y),(X,y),(X,Y),(x,Y)]
        found=[s for s,r in words if inside(((r[0]+r[2])/2,(r[1]+r[3])/2),ps) and re.fullmatch('[A-Za-z][A-Za-z\x27.-]{2,}',s) and s.upper() not in ('TOILET','EXIT','ENTRY','UP','DOWN','W/W','V/W','W3','W2','W1')]
        if found:print(floor,id,':',' '.join(found))
