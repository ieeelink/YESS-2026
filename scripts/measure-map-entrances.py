"""Locate printed ground-floor entry labels for display, without changing the graph."""
import json, runpy
from pathlib import Path

root=Path(__file__).resolve().parents[1]
measure=runpy.run_path(str(root/'scripts/measure-venue-plans.py'))
doc=measure['fitz'].open(measure['PDF'])

def project(p,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1]
    t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy))) if dx or dy else 0
    return [a[0]+t*dx,a[1]+t*dy]

result={}; stair_directions={}
for path in sorted((root/'src/venues/data/floors').glob('*-ground.json')):
    floor=json.loads(path.read_text(encoding='utf8'))
    source=floor.get('planSource')
    if not source: continue
    page=doc[source['page']-1]
    words,_=measure['read_page'](page)
    sx,sy=9362/1900,6623/1344
    left,top,_,_=source['cropPixels']
    crop=measure['SHEETS'][floor['id']][1]
    marks=[]
    for i,(word,r) in enumerate(words):
        word=word.upper().strip()
        if word not in ('ENTRY','EXIT','PORCH','MAIN ENTRY') or not measure['inside'](r,crop): continue
        label='Main Entry' if word=='MAIN ENTRY' else 'Exit'
        if word=='ENTRY' and i:
            prev,pr=words[i-1]
            if prev.upper()=='MAIN' and abs((pr[1]+pr[3]-r[1]-r[3])/2)<4 and abs(pr[2]-r[0])<15:
                label='Main Entry'
        point=[(r[0]+r[2])/2*sx-left,(r[1]+r[3])/2*sy-top]
        candidates=[]
        for c in floor['corridors']+floor['stairs']+floor['rooms']+floor['facilities']:
            if c.get('hidden'): continue
            x,y,w,h=c['box']; ps=c.get('planPoints') or [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
            for a,b in zip(ps,ps[1:]+ps[:1]):
                q=project(point,a,b)
                candidates.append((sum((point[j]-q[j])**2 for j in (0,1))**.5,q))
        if not candidates: continue
        gap,wall=min(candidates,key=lambda item:item[0])
        if gap>450: continue
        if any(sum((wall[j]-m['point'][j])**2 for j in (0,1))<100**2 for m in marks): continue
        marks.append({'label':label,'printed':word,'point':[round(v,2) for v in wall],
                      'sourcePoint':[round(v,2) for v in point]})
    result[floor['id']]=marks
(root/'src/venues/data/plan-entrances.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
for path in sorted((root/'src/venues/data/floors').glob('*.json')):
    floor=json.loads(path.read_text(encoding='utf8')); source=floor.get('planSource')
    if not source: continue
    page=doc[source['page']-1]; words,_=measure['read_page'](page)
    left,top,_,_=source['cropPixels']; crop=measure['SHEETS'][floor['id']][1]
    marks=[]
    for word,r in words:
        if word.upper() not in ('UP','DN') or not measure['inside'](r,crop): continue
        p=[(r[0]+r[2])/2*(9362/1900)-left,(r[1]+r[3])/2*(6623/1344)-top]
        choices=[]
        for s in floor['stairs']:
            if s.get('hidden'): continue
            x,y,w,h=s['box']; q=[max(x,min(x+w,p[0])),max(y,min(y+h,p[1]))]
            choices.append((((p[0]-q[0])**2+(p[1]-q[1])**2)**.5,s['id']))
        if choices and min(choices)[0]<=100:
            marks.append({'label':word.upper(),'point':[round(v,2) for v in p],'stair':min(choices)[1]})
    stair_directions[floor['id']]=marks
(root/'src/venues/data/plan-stair-directions.json').write_text(json.dumps(stair_directions,indent=2)+'\n',encoding='utf8')
print('Measured',sum(map(len,result.values())),'printed entry markers across',len(result),'ground plans.')
