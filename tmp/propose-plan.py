import runpy, sys, json, math, collections
from pathlib import Path
sys.path.insert(0,'tmp/venue-tools')
from PIL import Image,ImageDraw,ImageFont
m=runpy.run_path('scripts/measure-venue-plans.py'); doc=m['fitz'].open(m['PDF'])
def merged(intervals):
    out=[]
    for a,b in sorted(intervals):
        if out and a<=out[-1][1]+1: out[-1]=(out[-1][0],max(b,out[-1][1]))
        else: out.append((a,b))
    return out
def axes(lines):
    out={a:collections.defaultdict(list) for a in ('h','v')}
    for d,p,a,b,c in lines:
        if c not in ((0,0,1),(1,0,0)): continue
        out[d][round(p*2)/2].append((a,b,1 if c==(0,0,1) else .70))
    # Merge double outlines of a wall into a single measured centreline.
    result={}
    for d,group in out.items():
        clusters=[]
        for p,ints in sorted(group.items()):
            if clusters and p-clusters[-1][0]<=3.5: clusters[-1][1].append((p,ints))
            else: clusters.append((p,[(p,ints)]))
        result[d]=[]
        for _,items in clusters:
            ints=[i for _,v in items for i in v]
            pos=sum(p*sum((b-a)*c for a,b,c in v) for p,v in items)/max(1,sum((b-a)*c for a,b,c in ints))
            blue=merged([(a,b) for a,b,c in ints if c==1]); allints=merged([(a,b) for a,b,c in ints]);
            result[d].append((pos,blue,allints))
    return result
def coverage(intervals,a,b):
    return min(1,sum(max(0,min(b,y)-max(a,x)) for x,y in intervals)/max(1,b-a))
def scoreline(line,a,b):
    _,blue,allints=line
    return max(coverage(blue,a,b),.70*coverage(allints,a,b))
def propose(word,ax,other,crop):
    x0,y0,x1,y1=word; x,y=(x0+x1)/2,(y0+y1)/2
    def candidates(d,sign):
        v,lo,hi,along=(x,x0,x1,y) if d=='v' else (y,y0,y1,x)
        found=[]
        for line in ax[d]:
            p=line[0]
            if sign*(p-v)<0 or (sign<0 and p>lo-1) or (sign>0 and p<hi+1): continue
            dist=abs(p-v)
            if dist>350: continue
            if (d=='v' and not crop[0]<=p<=crop[2]) or (d=='h' and not crop[1]<=p<=crop[3]): continue
            support=scoreline(line,along-20,along+20)
            # Include walls whose door opening is centred on the label.
            if support<.10: continue
            found.append((dist/130-support*.8,line))
        return [v[1] for v in sorted(found,key=lambda t:t[0])[:7]]
    sides=[candidates('v',-1),candidates('h',-1),candidates('v',1),candidates('h',1)]
    best=None
    for l in sides[0]:
      for t in sides[1]:
       for r in sides[2]:
        for b in sides[3]:
            L,T,R,B=l[0],t[0],r[0],b[0]; w,h=R-L,B-T
            if w<12 or h<12 or max(w/h,h/w)>12: continue
            cov=[scoreline(l,T,B),scoreline(r,T,B),scoreline(t,L,R),scoreline(b,L,R)]
            if min(cov)<.16: continue
            inside=sum(1 for ox,oy in other if L+3<ox<R-3 and T+3<oy<B-3)
            score=sum(cov)+min(cov)*1.2+min(5,math.log(w*h/400))*.08-inside*1.8
            # Prefer a room containing its label near the middle, while allowing
            # labels placed near an edge of an architectural outline.
            score-=.15*(abs((x-L)/w-.5)+abs((y-T)/h-.5))
            if best is None or score>best[0]: best=(score,[L,T,R,B],cov)
    return best
for f,(n,crop) in m['SHEETS'].items():
 if len(sys.argv)>1 and f not in sys.argv[1:]: continue
 page=doc[n-1]; words,lines=m['read_page'](page); ax=axes(lines)
 codes=[(s,r) for s,r in words if m['CODE'].fullmatch(s) and m['inside'](r,crop)]
 result=[]
 for i,(s,r) in enumerate(codes):
    other=[((v[0]+v[2])/2,(v[1]+v[3])/2) for j,(_,v) in enumerate(codes) if j!=i]
    best=propose(r,ax,other,crop)
    result.append({'label':s,'word':r,'box':best[1] if best else None,'score':round(best[0],2) if best else None})
 Path(f'tmp/{f}-proposals.json').write_text(json.dumps(result,indent=2))
 im=Image.open(f'tmp/venue-v2-reference/floor-{n:02}.preview.jpg').crop(crop).convert('RGB'); dr=ImageDraw.Draw(im,'RGBA')
 for obj in result:
    if not obj['box']: continue
    a,b,c,d=obj['box']; box=(a-crop[0],b-crop[1],c-crop[0],d-crop[1]);dr.rectangle(box,fill=(0,180,100,32),outline=(0,140,70,255),width=2)
 im.thumbnail((1600,1000));im.save(f'tmp/plan-views/{f}-proposal.png')
 print(f,len(result),sum(bool(x['box']) for x in result),flush=True)
