import runpy, sys, json
from pathlib import Path
sys.path.insert(0,'tmp/venue-tools')
import cv2, numpy as np
m=runpy.run_path('scripts/measure-venue-plans.py'); fitz=m['fitz']
floor=sys.argv[1]; number,crop=m['SHEETS'][floor]; page=fitz.open(m['PDF'])[number-1]
words,lines=m['read_page'](page)
S=3; x0,y0,x1,y1=crop; mask=np.zeros((round((y1-y0)*S),round((x1-x0)*S)),np.uint8)
for d,p,l,h,c in lines:
    if c not in [(0,0,1),(1,0,0)]: continue
    if h-l<12: continue
    if d=='v': a,b=((p-x0)*S,(l-y0)*S),((p-x0)*S,(h-y0)*S)
    else: a,b=((l-x0)*S,(p-y0)*S),((h-x0)*S,(p-y0)*S)
    cv2.line(mask,tuple(map(round,a)),tuple(map(round,b)),255,2)
for direction in [0,1]:
    kernel=cv2.getStructuringElement(cv2.MORPH_RECT,(1,45) if direction==0 else (45,1))
    mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,kernel)
mask=cv2.dilate(mask,np.ones((3,3),np.uint8))
n,labels,stats,centers=cv2.connectedComponentsWithStats(255-mask,8)
out=[]
for w,r in words:
    if not m['CODE'].fullmatch(w) or not m['inside'](r,crop): continue
    x,y=round(((r[0]+r[2])/2-x0)*S),round(((r[1]+r[3])/2-y0)*S)
    if not (0<=x<mask.shape[1] and 0<=y<mask.shape[0]): continue
    k=labels[y,x]; bx,by,bw,bh,area=stats[k]
    box=[round(bx/S+x0,1),round(by/S+y0,1),round((bx+bw)/S+x0,1),round((by+bh)/S+y0,1)]
    out.append((w,box,int(area/S/S),int(k)))
print(json.dumps(out))
colors=np.random.default_rng(22).integers(70,240,(n,3),dtype=np.uint8); colors[0]=0
im=colors[labels]; im[mask>0]=0
cv2.imwrite(f'tmp/{floor}-segments.png',cv2.resize(im,None,fx=.5,fy=.5))
