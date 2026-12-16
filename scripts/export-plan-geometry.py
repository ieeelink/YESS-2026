"""Export reviewed source measurements to venue data.

Run after rendering the PDF at 200 dpi with measure-venue-plans.py. PyMuPDF is
used as a ruler for the annotated wall coordinates. The website uses the
exported JSON and has no Python dependency.
"""
import argparse, importlib.util, json, math, re, runpy
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
m=runpy.run_path(str(ROOT/'scripts/measure-venue-plans.py'))
from shapely import snap
from shapely.geometry import Point, Polygon
ann=runpy.run_path(str(ROOT/'scripts/plan-annotations.py'))
fitz=m['fitz']; doc=fitz.open(m['PDF'])
args=argparse.ArgumentParser()
args.add_argument('--output',default='tmp/venue-plan-export')
args.add_argument('--base',default='src/venues/data/floors')
args.add_argument('--only',help='Comma-separated floor IDs for a focused export')
opt=args.parse_args()
selected=set(opt.only.split(',')) if opt.only else None
out=ROOT/opt.output; out.mkdir(parents=True,exist_ok=True)
base=ROOT/opt.base
previous_washrooms=ROOT/'src/venues/data/washrooms.json'
previous_washrooms={w['id']:w for w in json.loads(previous_washrooms.read_text(encoding='utf8'))} if previous_washrooms.exists() else {}
washrooms=[]; printed={}; guesses=[]; issues=[]; result={}; geometry_changes=[]
PRINTED={'A-307':'A0307','B-110(a)':'B-110-A','D-foundry':'FOUNTRY',
 'A-vice-principal':'VICE PRINCIPAL','A-second-cooler':'COOLER',
 'D-welding':'WELDING','D-smithy':'SMITHY','D-carpentry':'CARPENTRY',
 'D-staff':'STAFF','D-fittings':'FITTINGS','D-sheet-metal':'SHEET METAL','D-store':'STORE',
 'E-power-systems-lab':'POWER SYSTEMS LAB','E-digital-lab':'DIGITAL LAB',
 'E-staff':'STAFF','E-store':'STORE','E-drives-lab':'DRIVES LAB',
 'F-green-room-west':'GREEN ROOM','F-green-room-east':'GREEN ROOM',
 'F-registration':'REGISTRATION DESK','F-dining-hall':'DINING HALL','B-basement-parking':'PARKING',
 'D-superintendent':'Workshop Superintendent','E-superintendent':'Workshop Superintendent',
 'F-kitchen':'KITCHEN','F-pantry':'PANTRY','F-store':'STORE','F-work-area':'WORK AREA','F-room':'ROOM'}
PRINTED.update({'H-C-003':'C-003','H-C-004':'C-004','G-107(a)':'G - 107(a)'})
NEW_ROOMS={'D-superintendent':'Workshop Superintendent','E-superintendent':'Workshop Superintendent',
 'F-kitchen':'Kitchen','F-pantry':'Pantry','F-store':'Store','F-work-area':'Work Area','F-room':'Room',
 'G-107(a)':'G-107(a)'}
EXTRA_LABELS={
 'B-second':['B-315(d)','B-315(a)','B-315(b)','B-304(b)'],
 'B-ground':['B-104(a)'], 'G-ground':['G-104']}
FEATURE_WORDS={'LOBBY','VERANDAH','PASSAGE','PORCH','TERRACE','LIFT'}
SECONDARY={'A-303':'Physics Lab & Chemistry Lab','B-111':'STAFF RM','B-115':'STAFF RM',
 'B-104':'SHANNON HALL','B-303':'ARYABHATA HALL','B-304(a)':'PASCAL HALL',
 'C-204':'NETWORKING LAB','C-203':'SOFTWARE LAB-3','C-202':'SOFTWARE LAB-2','C-201':'SOFTWARE LAB-1',
 'D-07':'ELECTRICAL WORKSHOP','E-11':'ELECTRICAL MACHINES LAB',
 'F-100':['OLYMPIA','MAIN AUDITORIUM'],'F-001':'CANTEEN','F-210':'CHANGING ROOM(GIRLS)',
 'G-202':'PAVEMENT ENGINEERING LABORATORY',
 'G-104(a)':'MATERIAL TESTING LAB-1','G-102':'GEOTECHNICAL ENGINEERING LABORATORY',
 'G-314':'STAFF ROOM','G-313':'PG LECTURE HALL','G-312':'PG LECTURE HALL',
 'G-311':'UG LECTURE HALL','G-307':'ELECTIVE/ TUTORIAL','G-306':'LECTURE HALL',
 'G-308':'LECTURE HALL','G-309':'ELECTIVE/ TUTORIAL','G-301':'RECEPTION',
 'G-305':'DRAWING HALL','G-304':'VISVESVARAYA HALL',
 'G-414':'STAFF ROOM','G-413':'PG LECTURE HALL','G-412':'PG LECTURE HALL',
 'G-411':'UG LECTURE HALL','G-407':'LECTURE HALL','G-406':'LECTURE HALL',
 'G-408':'LECTURE HALL','G-409':'LECTURE HALL','G-107(a)':'ROOM','H-302(a)':'DYNAMICS LAB',
 'H-301(a)':'VAIMANIKA AERO INNOVATION LAB','H-309':'STAFF',
 'H-002':'C.N.C LAB','H-101':'HEAT ENGINES LAB','H-102':'FLUID MECHANICS AND MACHINES LAB'}
AREA_LABELS={'server-room':'SERVER ROOM','ccf-for-staff':'CCF FOR STAFF','ups':'UPS','photostat':'PHOTOSTAT',
 'canteen-below':'CANTEEN BELOW','room-north':'ROOM','room-south':'ROOM','asst-bursar':'ASST. BURSAR'}
AREA_ROOMS={'dining','store','server','server-room','ccf-for-staff','ups','photostat','room-north','room-south','asst-bursar'}
AREA_SECONDARY={'server':['UPS'],'courtyard-below':['BALCONY BELOW']}
SHARED={'B-114(a)':'B-114'}
LABEL_ONLY={'A-second-cooler'}

def norm(s): return re.sub(r'[^a-z0-9]','',s.lower())
def parse_shape(tokens):
    if ',' in tokens[0]: return [tuple(map(float,p.split(','))) for p in tokens]
    l,t,r,b=map(float,tokens[:4]); return [(l,t),(r,t),(r,b),(l,b)]
def center(ps): return (sum(p[0] for p in ps)/len(ps),sum(p[1] for p in ps)/len(ps))
def bbox(ps):
    xs=[p[0] for p in ps];ys=[p[1] for p in ps]
    return [min(xs),min(ys),max(xs)-min(xs),max(ys)-min(ys)]
def point_in(p,ps):
    v=False
    for a,b in zip(ps,ps[1:]+ps[:1]):
        if (a[1]>p[1])!=(b[1]>p[1]) and p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]: v=not v
    return v
def project(p,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1]; den=dx*dx+dy*dy
    t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)) if den else 0
    return (a[0]+t*dx,a[1]+t*dy)
def dist(a,b): return math.hypot(a[0]-b[0],a[1]-b[1])
def lines_of(text): return [line.strip() for line in text.splitlines() if line.strip()]
def convert(p): return [round(p[0]*sx-crop_px[0]),round(p[1]*sy-crop_px[1])]
def shape(ps):
    # Straight walls are snapped to measured source strokes over the side span.
    snapped=[]
    for i,p in enumerate(ps):
        prev,nxt=ps[i-1],ps[(i+1)%len(ps)]
        xy=list(p)
        for axis,direction in ((0,'v'),(1,'h')):
            neighbor=next((q for q in (prev,nxt) if abs(q[axis]-p[axis])<.01),None)
            if neighbor is None: continue
            lo,hi=sorted((p[1-axis],neighbor[1-axis]))
            candidates=[]
            for d,pos,a,b,col in lines:
                overlap=max(0,min(hi,b)-max(lo,a))
                if d==direction and abs(pos-p[axis])<=3.5 and overlap>=min(12,(hi-lo)*.22):
                    candidates.append((abs(pos-p[axis])+(0 if col==(0,0,1) else .7),pos)) 
            if candidates: xy[axis]=min(candidates)[1]
        if xy==list(p) and len(ps)>4:
            nearby=[q for q in vertices if dist(p,q)<3]
            if nearby: xy=list(min(nearby,key=lambda q:dist(p,q)))
        snapped.append(tuple(xy))
    return [convert(p) for p in snapped]
def geometry(ps):
    b=bbox(ps)
    rectangular=len(ps)==4 and len(set(p[0] for p in ps))==2 and len(set(p[1] for p in ps))==2
    return {'box':b,'planBox':b,'source':'plan',**({} if rectangular else {'planPoints':ps})}
def rect_distance(p,b):
    x,y,w,h=b;return dist(p,(max(x,min(x+w,p[0])),max(y,min(y+h,p[1]))))
def corridor_distance(p,co):
    if not co.get('planPoints'): return rect_distance(p,co['box'])
    ps=co['planPoints']
    if point_in(p,ps): return 0
    return min(dist(p,project(p,a,b)) for a,b in zip(ps,ps[1:]+ps[:1]))
def outline(obj):
    if obj.get('planPoints'): return obj['planPoints']
    x,y,w,h=obj['box'];return [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]
def join_point(a,b):
    pa,pb=outline(a),outline(b); shared=[]
    for p in pa:
        if point_in(p,pb): shared.append(p)
    for p in pb:
        if point_in(p,pa): shared.append(p)
    closest=(float('inf'),None)
    for p,q in zip(pa,pa[1:]+pa[:1]):
        for u,v in zip(pb,pb[1:]+pb[:1]):
            dx,dy=q[0]-p[0],q[1]-p[1];ex,ey=v[0]-u[0],v[1]-u[1]
            den=dx*ey-dy*ex
            if abs(den)>1e-8:
                t=((u[0]-p[0])*ey-(u[1]-p[1])*ex)/den
                s=((u[0]-p[0])*dy-(u[1]-p[1])*dx)/den
                if 0<=t<=1 and 0<=s<=1: shared.append((p[0]+t*dx,p[1]+t*dy))
            for x,y,z in ((p,u,v),(q,u,v),(u,p,q),(v,p,q)):
                near=project(x,y,z); d=dist(x,near)
                if d<closest[0]: closest=(d,((x[0]+near[0])/2,(x[1]+near[1])/2))
    if shared: return list(map(round,center(shared)))
    return list(map(round,closest[1])) if closest[0]<=12 else None
def room_access(ps,rooms):
    choices=[]
    for room in rooms:
        if room.get('labelOnly') or room.get('sharedWith') or room.get('confirmed') is False: continue
        x,y,w,h=room['box']
        boundary=room.get('planPoints') or [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]
        def distance(p):
            if point_in(p,boundary): return 0
            return min(dist(p,project(p,a,b)) for a,b in zip(boundary,boundary[1:]+boundary[:1]))
        for a,b in zip(ps,ps[1:]+ps[:1]):
            close=[(i/50,(a[0]+(b[0]-a[0])*i/50,a[1]+(b[1]-a[1])*i/50)) for i in range(51)]
            close=[(t,p) for t,p in close if distance(p)<=12]
            if len(close)<3: continue
            t=(close[0][0]+close[-1][0])/2
            p=(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
            end=room['door']
            if any(distance((p[0]+(end[0]-p[0])*i/10,p[1]+(end[1]-p[1])*i/10))>12 for i in range(1,10)): continue
            choices.append((dist(p,end),[round(v,3) for v in p],room))
    return min(choices,key=lambda c:c[0]) if choices else None
def nearest_door(ps,corridors):
    best=None
    for co in corridors:
        for p,q in zip(ps,ps[1:]+ps[:1]):
            # Use the midpoint of the wall portion facing the walking surface.
            samples=[(i/50,(p[0]+(q[0]-p[0])*i/50,p[1]+(q[1]-p[1])*i/50)) for i in range(51)]
            near=[t for t,s in samples if corridor_distance(s,co)<=12]
            t=(min(near)+max(near))/2 if near else .5
            door=(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t)
            gap=corridor_distance(door,co)
            score=gap*10+dist(door,project(door,*co['spine']))*.05
            if best is None or score<best[0]: best=(score,door,co,gap)
    if not best: raise ValueError(f'{floor}: no corridor for {c}')
    _,door,co,gap=best
    return [round(v,3) for v in door],co['id'],gap

def opening_door(ps,corridors,arcs):
    # A quarter-circle door swing has one endpoint on the wall and its
    # other endpoint at approximately one radius perpendicular to that wall.
    candidates=[]
    x,y,w,h=bbox(ps)
    for a,b in arcs:
        if not (x-100<=a[0]<=x+w+100 and y-100<=a[1]<=y+h+100): continue
        for p,q in ((a,b),(b,a)):
            for u,v in zip(ps,ps[1:]+ps[:1]):
                pp,qq=project(p,u,v),project(q,u,v)
                radius=dist(p,q)
                if dist(p,pp)>16 or not .50*radius<dist(q,qq)<.90*radius: continue
                if not .50*radius<dist(pp,qq)<.90*radius: continue
                door=[round((pp[i]+qq[i])/2) for i in (0,1)]
                for co in corridors:
                    gap=corridor_distance(door,co)
                    if gap<=12: candidates.append((gap+dist(door,project(door,*co['spine']))*.01,door,co['id'],gap))
    if candidates:
        _,door,co,gap=min(candidates,key=lambda c:c[0]);return door,co,gap,'plan-opening'
    door,co,gap=nearest_door(ps,corridors)
    return door,co,gap,'wall-midpoint'
def source_text(label,ps):
    b=bbox(ps); x,y,w,h=b
    # Check against the PDF text on this sheet. Some CAD labels are split into
    # separate spans, so the normalized sheet text is also checked.
    if norm(label) in sheet_text or all(norm(t) in {norm(w) for w in sheet_words} for t in label.split()): return label
    issues.append(f'{floor}: PDF text missing for {label}')
    return label
def text_point(label,ps):
    # Keep printed text at its source position, including labels beside a wall.
    c=center(ps); found=[]
    # CAD text sometimes splits a room code into "G", "-", "214".
    target=norm(label)
    sequences=[]
    for i in range(len(words)):
        for n in range(1,6):
            seq=words[i:i+n]
            if len(seq)!=n: break
            combined=norm(''.join(w for w,_ in seq))
            if combined==target:
                points=[convert(((r[0]+r[2])/2,(r[1]+r[3])/2)) for _,r in seq]
                p=list(map(round,center(points)))
                sequences.append((dist(p,c),p,' '.join(w for w,_ in seq)))
                break
            if len(combined)>len(target): break
    if sequences:
        d,p,printed_label=min(sequences,key=lambda v:v[0])
        if d<=max(200,math.hypot(*bbox(ps)[2:])*.65): return p,printed_label
    for token in label.split():
        target=norm(token)
        if not target and token!='&': continue
        matches=[]
        for word,r in words:
            if norm(word)!=target or (token=='&' and word!='&'): continue
            p=convert(((r[0]+r[2])/2,(r[1]+r[3])/2))
            matches.append((dist(p,c),p,word))
        if not matches: return None
        d,p,word=min(matches,key=lambda v:v[0])
        if d>max(200,math.hypot(*bbox(ps)[2:])*.65): return None
        found.append((p,word))
    return (list(map(round,center([p for p,_ in found]))),' '.join(w for _,w in found)) if found else None
def text_angle(p):
    choices=[]
    for bounds,angle in text_lines:
        x,y,X,Y=bounds
        if x-8<=p[0]<=X+8 and y-8<=p[1]<=Y+8:
            choices.append(((X-x)*(Y-y),angle))
    return min(choices)[1] if choices else 0

for floor,(page_no,crop) in m['SHEETS'].items():
    if selected and floor not in selected: continue
    page=doc[page_no-1]
    drawings=page.get_drawings()
    words,lines=m['read_page'](page,drawings)
    vertices=[]; arcs=[]
    for dr in drawings:
        if tuple(round(c,2) for c in (dr.get('color') or ())) not in ((0,0,1),(1,0,0),(.87,.54,.43),(1,1,.5)): continue
        for it in dr['items']:
            if it[0]=='l':
                vertices.extend([m['pt'](it[1],page),m['pt'](it[2],page)])
            elif it[0]=='c':
                points=[m['pt'](p,page) for p in it[1:5]]
                a,b=points[0],points[-1]; radius=dist(a,b)/math.sqrt(2)
                if 3<=radius<=25 and dist(points[1],project(points[1],a,b))>radius*.08:
                    arcs.append((a,b))
    sx,sy=9362/1900,6623/1344
    crop_px=[round(crop[0]*sx),round(crop[1]*sy),round(crop[2]*sx),round(crop[3]*sy)]
    arcs=[(convert(a),convert(b)) for a,b in arcs]
    text_lines=[]
    for block in page.get_text('dict')['blocks']:
        for ln in block.get('lines',[]):
            r=m['bounds'](fitz.Rect(ln['bbox']),page)
            origin=m['pt'](fitz.Point(0,0),page); direction=m['pt'](fitz.Point(*ln['dir']),page)
            angle=math.degrees(math.atan2(direction[1]-origin[1],direction[0]-origin[0]))
            while angle>90: angle-=180
            while angle<-90: angle+=180
            text_lines.append(([*convert(r[:2]),*convert(r[2:])],round(angle,2)))
    sheet_words=[s for s,r in words if m['inside'](r,crop)]
    sheet_text=norm(' '.join(sheet_words))
    printed[floor]=sheet_words
    old=json.loads((base/f'{floor}.json').read_text(encoding='utf8'))
    oldrooms={r['id']:r for r in old['rooms']+old['toilets']+old['facilities']}
    for id,w in previous_washrooms.items():
        if w['floor']==floor and w.get('label') and id not in oldrooms:
            oldrooms[id]={'id':id,'label':w['label'],'type':'facility'}
    f={k:old[k] for k in ('id','block','label','level')}
    f.update(viewBox=[0,0,crop_px[2]-crop_px[0],crop_px[3]-crop_px[1]],
      rooms=[],toilets=[],facilities=[],corridors=[],stairs=[],lifts=[],entries=[],
      connections=old['connections'],areas=[],labels=[],joins=[],
      planSource={'page':page_no,'cropPixels':crop_px,'dpi':200})
    result[floor]=f
    print(f'Measuring {floor}',flush=True)
    features=lines_of(ann['FEATURES'].get(floor,''))
    for row in features:
        typ,name,*coords=row.split(); ps=shape(parse_shape(coords)); g=geometry(ps)
        if typ=='c':
            x,y,w,h=g['box']
            if 'planPoints' in g and len(ps)==4:
                a,b,c,d=ps; spine=[[round((a[0]+d[0])/2),round((a[1]+d[1])/2)],[round((b[0]+c[0])/2),round((b[1]+c[1])/2)]]
            elif w>=h: spine=[[x,y+h//2],[x+w,y+h//2]]
            else: spine=[[x+w//2,y],[x+w//2,y+h]]
            label=name.replace('-',' ').capitalize()
            co={'id':f'{floor}:{name}','label':label,'box':g['box'],'planBox':g['box'],'source':'plan','spine':spine}
            if 'planPoints' in g: co['planPoints']=g['planPoints']
            co['hidden']=True
            for word,rect in words:
                if word.upper() not in ('VERANDAH','PASSAGE','LOBBY','PORCH','HALLWAY','BALCONY'): continue
                p=convert(((rect[0]+rect[2])/2,(rect[1]+rect[3])/2))
                if point_in(p,ps):
                    co['hidden']=False
                    f['labels'].append({'label':'Lobby' if word.upper()=='LOBBY' else word,'point':p,'angle':text_angle(p),'source':'plan'})
            f['corridors'].append(co)
        elif typ in ('s','l'):
            x,y,w,h=g['box']; typname='stair' if typ=='s' else 'lift'
            obj={'id':f'{floor}:{typname}:{name}','shaft':name,'box':g['box'],'planBox':g['box'],'source':'plan','point':[x+w//2,y+h//2]}
            if 'planPoints' in g: obj['planPoints']=g['planPoints']
            f['stairs' if typ=='s' else 'lifts'].append(obj)
        elif typ=='a':
            label=('CHANGING ROOM' if floor=='F-second' and name=='room-south' else AREA_LABELS.get(name)) or {'basketball-court':'BASKETBALL COURT','stage':'STAGE','terrace':'TERRACE',
              'lower-terrace':'LOWER TERRACE','roof-terrace':'ROOF TERRACE','indoor-play-area-below':'INDOOR PLAY AREA BELOW',
              'courtyard-below':'COURT YARD BELOW','porch':'PORCH'}.get(name,name.upper())
            if floor=='B-ground' and name=='stage': label='STAGE (BELOW FLOOR)'
            position=text_point(label,ps)
            source_text(label,ps)
            f['areas'].append({'id':f'{floor}:area:{name}','label':label,'box':g['box'],'planBox':g['box'],'source':'plan',
                'kind':'room' if name in AREA_ROOMS else 'court' if 'court' in name else 'open',
                **({'labelPoint':position[0],'labelAngle':text_angle(position[0])} if position else {}),
                **({'planPoints':g['planPoints']} if 'planPoints' in g else {})})
            for secondary in AREA_SECONDARY.get(name,[]):
                match=text_point(secondary,ps)
                if match:
                    p,printed_label=match
                    f['labels'].append({'label':printed_label,'point':p,'angle':text_angle(p),'source':'plan','secondary':True})
            if name=='terrace':
                for word,r in words:
                    p=convert(((r[0]+r[2])/2,(r[1]+r[3])/2))
                    if norm(word)==norm(label) and point_in(p,ps) and (not position or dist(p,position[0])>100):
                        f['labels'].append({'label':word,'point':p,'angle':text_angle(p),'source':'plan'})
    if not f['corridors']: issues.append(f'{floor}: no walking surface')
    # Stair footprints are walkable landing surfaces in the graph. They are
    # already drawn as stairs and never receive a second visible fill.
    for stair in f['stairs']:
        if not any(join_point(stair,c) for c in f['corridors']): continue
        x,y,w,h=stair['box']
        spine=([[x,y+h/2],[x+w,y+h/2]] if w>=h else [[x+w/2,y],[x+w/2,y+h]])
        if len(stair.get('planPoints',[]))==4:
            a,b,c,d=stair['planPoints']
            mid=lambda p,q:[(p[0]+q[0])/2,(p[1]+q[1])/2]
            candidates=[(mid(a,b),mid(c,d)),(mid(b,c),mid(d,a))]
            spine=list(max(candidates,key=lambda pair:dist(*pair)))
        f['corridors'].append({'id':stair['id']+':access','label':'Stair landing','box':stair['box'],
          'planBox':stair['box'],'source':'plan','spine':spine,'hidden':True,
          **({'planPoints':stair['planPoints']} if stair.get('planPoints') else {})})
    for row in lines_of(ann['ROOMS'].get(floor,'')):
        id,*coords=row.split(); ps=shape(parse_shape(coords));g=geometry(ps)
        oldroom=oldrooms.get(id)
        if id=='G-202' and not oldroom:
            oldroom={**oldrooms['G-204'],'id':id,'label':id}
        if not oldroom and id in NEW_ROOMS:
            oldroom={'id':id,'label':NEW_ROOMS[id],'type':'room'}
        if not oldroom:
            issues.append(f'{floor}: no existing venue {id}');continue
        label=PRINTED.get(id,oldroom['label'])
        if oldroom.get('type') in ('room','hall','lab') and re.search(r'\d',label) and norm(label) not in sheet_text:
            issues.append(f'{floor}: label {label} not found')
        source_text(label,ps)
        door,co,gap,door_source=opening_door(ps,f['corridors'],arcs)
        room={k:oldroom[k] for k in ('id','label','type','aliases','facility') if k in oldroom}
        room.update(g,sourceLabel=label,printedLabel=label,door=door,corridor=co,confirmed=oldroom.get('confirmed',True),doorSource=door_source)
        if oldroom.get('hallName'): room['hallName']=oldroom['hallName']
        if id in ('B-111','B-115'): room['hallName']='Staff Room'
        primary=text_point(label,ps)
        if primary:
            room['labelPoint'],room['printedLabel']=primary
            room['labelAngle']=text_angle(primary[0])
        if id in SECONDARY:
            labels=SECONDARY[id] if isinstance(SECONDARY[id],list) else [SECONDARY[id]]
            for text in labels:
                secondary=text_point(text,ps)
                if secondary:
                    p,printed_label=secondary
                    if id in ('C-201','C-202','C-203'): printed_label=text
                    f['labels'].append({'label':printed_label,'point':p,'angle':text_angle(p),'source':'plan','secondary':True})
        if id in SHARED:
            room['sharedWith']=SHARED[id]
            rect=next((r for word,r in words if norm(word)==norm(label)),None)
            if rect: f['labels'].append({'label':label,'point':convert(((rect[0]+rect[2])/2,(rect[1]+rect[3])/2)),'source':'plan'})
        if id in LABEL_ONLY: room['labelOnly']=True
        if id in ('H-001','B-basement-parking'): room['walkable']=True
        if gap>12:
            room['confirmed']=False
            issues.append(f'{floor}: {id} is {gap:.0f}px from the nearest walking surface')
        if id not in SHARED and door_source=='wall-midpoint': guesses.append((floor,id,'wall midpoint'))
        f['rooms'].append(room)
    for _ in range(3):
        for room in f['rooms']:
            if room.get('confirmed') is not False or room['id'] not in NEW_ROOMS: continue
            access=room_access(outline(room),[r for r in f['rooms'] if r['id']!=room['id']])
            if access:
                _,door,host=access
                room.update(door=door,corridor=host['corridor'],accessRoom=host['id'],confirmed=True,doorSource='wall-midpoint')
    for row in lines_of(ann['WASHROOMS'].get(floor,'')):
        tokens=row.split(); id=tokens[0]
        end=next(i for i,t in enumerate(tokens[1:],1) if t in ('girls','boys','staff','accessible','unspecified'))
        ps=shape(parse_shape(tokens[1:end])); g=geometry(ps); kind=tokens[end]; label=' '.join(tokens[end+1:])
        source_text(label,ps)
        door,co,gap,door_source=opening_door(ps,f['corridors'],arcs)
        item={'id':id,'block':f['block'],'floor':floor,'planBox':g['box'],'kind':kind,'source':'plan-label',
          'sourceLabel':label,'door':door,'corridor':co,'doorSource':door_source}
        if previous_washrooms.get(id,{}).get('source')=='organiser':
            item.update(kind=previous_washrooms[id]['kind'],source='organiser')
        if gap>12:
            host=next((w for w in washrooms if w['id']=='H-basement-1-toilet-3'),None) if id.startswith('H-basement-1-wc-') else None
            access=room_access(ps,f['rooms']) if not host else None
            if host:
                x,y,w,h=host['planBox']
                host_shape={'id':host['id'],'box':host['planBox'],'planPoints':host.get('planPoints'),
                    'spine':[[x+w/2,y],[x+w/2,y+h]]}
                door,_,_,door_source=opening_door(ps,[host_shape],arcs)
                item.update(door=door,corridor=host['corridor'],accessRoom=host['id'],doorSource=door_source)
                if host.get('confirmed') is False: item['confirmed']=False
            elif access:
                _,door,host=access
                item.update(door=door,corridor=host['corridor'],accessRoom=host['id'],doorSource='wall-midpoint')
                door_source='wall-midpoint'
            else:
                item['confirmed']=False
                issues.append(f'{floor}: {id} is {gap:.0f}px from the nearest walking surface')
        if id in oldrooms: item['label']=oldrooms[id]['label']
        if 'planPoints' in g: item['planPoints']=g['planPoints']
        nearest=min(f['rooms'],key=lambda r:dist(center(ps),center([(r['box'][0],r['box'][1]),(r['box'][0]+r['box'][2],r['box'][1]+r['box'][3])])),default=None)
        if nearest: item['nearestRoom']=nearest['label']
        if id.startswith('H-basement-1-wc-'): item['kindEvidence']='GENTS in the shared washroom'
        if id=='K-toilet':
            item['confirmed']=False
        if id in oldrooms and re.match(r'^[A-Z]-\d',oldrooms[id]['label']):
            position=text_point(oldrooms[id]['label'],ps)
            if position: item['labelPoint']=position[0]
        washrooms.append(item)
        if door_source=='wall-midpoint': guesses.append((floor,id,'wall midpoint'))
    if floor=='F-ground':
        # Preserve the existing graph-only inter-floor link at the main entry.
        p=convert((920,1190))
        f['stairs'].append({'id':'F-ground:stair:auditorium-entry','shaft':'auditorium-entry',
            'box':[p[0],p[1],1,1],'point':p,'hidden':True})
    # Printed labels without a distinct wall boundary remain text only.
    for label in EXTRA_LABELS.get(floor,[]):
        for word,r in words:
            if norm(word)==norm(label) and m['inside'](r,crop):
                p=convert(((r[0]+r[2])/2,(r[1]+r[3])/2))
                f['labels'].append({'label':word,'point':p,'angle':text_angle(p),'source':'plan'})
    for word,r in words:
        if word.upper() not in FEATURE_WORDS or not m['inside'](r,crop): continue
        p=convert(((r[0]+r[2])/2,(r[1]+r[3])/2))
        if any(a['label']==word.upper() and a.get('labelPoint') and dist(p,a['labelPoint'])<100 for a in f['areas']): continue
        if not any(point_in(p,outline(c)) for c in f['corridors']+f['lifts']): continue
        if not any(dist(p,x['point'])<30 and norm(word)==norm(x['label']) for x in f['labels']):
            f['labels'].append({'label':'Lobby' if word.upper()=='LOBBY' else word,'point':p,'angle':text_angle(p),'source':'plan'})
    phrases={'H-ground':{'entry-lobby':'ENTRANCE LOBBY'},'G-ground':{'exit-access':'ENTRANCE LOBBY'},
      'H-basement':{'entrance-hall':'ENTRANCE HALL'},'G-second':{'main':'PROFESSOR'}}
    for name,phrase in phrases.get(floor,{}).items():
        co=next(c for c in f['corridors'] if c['id']==f'{floor}:{name}')
        match=text_point(phrase,outline(co))
        if not match or not point_in(match[0],outline(co)): continue
        p,printed_label=match
        f['labels']=[l for l in f['labels'] if not (point_in(l['point'],outline(co)) and
          norm(l['label']) in ('lobby','hall',norm(phrase)))]
        f['labels'].append({'label':printed_label,'point':p,'angle':text_angle(p),'source':'plan'})
        co['hidden']=False
    # Reconnect landings to the nearest walking surface.
    for landing in f['stairs']+f['lifts']:
        p=landing['point']; co=min(f['corridors'],key=lambda c:dist(p,project(p,*c['spine'])))
        landing['point']=list(map(round,project(p,*co['spine']))); landing['corridor']=co['id']
    for a in f['corridors']:
        for b in f['corridors']:
            if a['id']>=b['id']: continue
            p=join_point(a,b)
            if p: f['joins'].append({'a':a['id'],'b':b['id'],'point':p,'confirmed':True})
    for entry in old['entries']:
        suffix=entry['corridor'].split(':')[-1]
        co=next((c for c in f['corridors'] if c['id']==f'{floor}:{suffix}'),f['corridors'][0])
        p=project(center([(co['box'][0],co['box'][1]),(co['box'][0]+co['box'][2],co['box'][1]+co['box'][3])]),*co['spine'])
        f['entries'].append({**entry,'point':list(map(round,p)),'corridor':co['id']})

# Floors without source drawings retain their existing graph-only landings.
for floor in ('A-first','C-ground'):
    if selected: continue
    f=json.loads((base/f'{floor}.json').read_text(encoding='utf8'))
    for landing in f['stairs']: landing['hidden']=True
    result[floor]=f

# Resolve shared walls at the measured washroom boundaries. The original
# room outline can include a corner occupied by a separately labelled toilet.
for floor,f in result.items():
    if not f.get('planSource'): continue
    ws=[w for w in washrooms if w['floor']==floor]
    toilets=[Polygon(outline({'box':w['planBox'],'planPoints':w.get('planPoints')})) for w in ws]
    used=[]
    for room in f['rooms']+f['facilities']:
        if room.get('labelOnly') or room.get('sharedWith'): continue
        original=Polygon(outline(room))
        if not original.is_valid:
            issues.append(f"{floor}: invalid outline {room['id']}");continue
        cuts=[t for t in toilets+used if original.intersection(t).area>0]
        updated=original
        for cut in cuts:
            updated=snap(updated,cut,12).difference(cut)
        if not updated.equals(original):
            if updated.geom_type!='Polygon' or updated.interiors:
                issues.append(f"{floor}: review split outline {room['id']}")
            else:
                pts=[list(p) for p in list(updated.exterior.coords)[:-1]]
                b=bbox(pts); room.update(box=b,planBox=b)
                rectangular=len(pts)==4 and len(set(p[0] for p in pts))==2 and len(set(p[1] for p in pts))==2
                if rectangular: room.pop('planPoints',None)
                else: room['planPoints']=pts
                geometry_changes.append(f"{floor}: trimmed {room['id']} at a shared wall")
                if updated.boundary.distance(Point(room['door']))>2:
                    door,co,gap=nearest_door(pts,f['corridors'])
                    room.update(door=door,corridor=co,doorSource='wall-midpoint')
                    room.pop('accessRoom',None)
                    if gap>12: room['confirmed']=False
        used.append(Polygon(outline(room)))

# Keep existing graph connections only where both endpoints remain represented.
node_ids={x['id'] for f in result.values() for x in f['stairs']+f['lifts']+f['entries']}
for f in result.values():
    for c in f['connections']:
        if c['from'] not in node_ids or c['to'] not in node_ids: issues.append(f"Missing existing link endpoint: {c}")
    (out/f"{f['id']}.json").write_text(json.dumps(f,indent=2)+'\n',encoding='utf8')
(out/'washrooms.json').write_text(json.dumps(washrooms,indent=2)+'\n',encoding='utf8')
(out/'plan-text.json').write_text(json.dumps(printed,indent=2)+'\n',encoding='utf8')
(out/'report.json').write_text(json.dumps({'issues':issues,'guessedDoors':guesses,'geometryChanges':geometry_changes},indent=2)+'\n',encoding='utf8')
print(f'Exported {len(result)} floors, {len(washrooms)} washrooms, {len(issues)} issues to {out}')
print('\n'.join(issues))
