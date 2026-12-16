"""Hand-authored fixed-grid plans from the reference rasters.

The maintained source is src/venues/data. This aid contains no PDF geometry.
"""
import json, runpy
from pathlib import Path
base=runpy.run_path('tmp/author-venue-rebuild.py')
plan,corridor,room,stair,entry,write,cp=[base[k] for k in ('plan','corridor','room','stair','entry','write','cp')]
root=Path('src/venues/data')
plans=[]

def join(f,a,b,p,confirmed=True):
    f['joins'].append(dict(a=a,b=b,point=p,confirmed=confirmed))
def place(f,id,box,c,side,**kw):
    room(f,id,box,c,side,**kw)
def link(f,a,b,kind='stair',confirmed=True):
    f['connections'].append({'from':a,'to':b,'type':kind,'confirmed':confirmed})
def vertical(f,name,box,label='Passage'):
    x,y,w,h=box
    return corridor(f,name,box,[[x+w/2,y],[x+w/2,y+h]],label)
def horizontal(f,name,box,label='Passage'):
    x,y,w,h=box
    return corridor(f,name,box,[[x,y+h/2],[x+w,y+h/2]],label)

# F Block first and second share the courtyard circulation pattern.
def f_circulation(id,label,level):
    f=plan(id,'F',label,level,850)
    top=horizontal(f,'north',[470,210,665,45],'Passage')
    west=vertical(f,'west',[470,255,65,480],'Balcony')
    east=vertical(f,'east',[930,255,50,480],'Passage')
    south=horizontal(f,'south',[20,735,960,45],'Entry passage')
    for a,b,p in [(top,west,[502,255]),(top,east,[955,255]),(west,south,[502,735]),(east,south,[955,735])]: join(f,a,b,p)
    return f,top,west,east,south

f,top,west,east,south=f_circulation('F-first','First Floor',1)
west_band=next(c for c in f['corridors'] if c['id']==west)
west_band.update(box=[470,115,65,620],spine=[[502.5,115],[502.5,735]])
rear=horizontal(f,'backstage',[20,85,515,30],'Backstage passage')
join(f,rear,west,[502.5,115])
for id,x in [('F-green-room-west',30),('F-green-room-east',290)]:
    place(f,id,[x,20,175,65],rear,'south',label='Green Room',type='facility')
place(f,'F-100',[20,115,450,620],south,'south',type='hall',hall='Olympia Main Auditorium',aliases=['Olympia','Main Auditorium'])
f['labels'].append(dict(label='Stage',point=[245,140]))
f['areas']=[dict(label='Canteen below',box=[555,275,350,365],kind='open')]
for id,box in [('F-109',[565,115,80,95]),('F-108A',[745,115,95,95]),('F-108',[840,115,90,95]),
               ('F-107',[930,115,95,95]),('F-106',[1025,115,110,95])]:
    place(f,id,box,top,'south')
stair(f,'north',[645,115,100,95],[695,210],top)
for id,box in [('F-105',[980,255,155,165]),('F-104',[980,490,155,130]),('F-103',[980,620,155,115])]:
    place(f,id,box,east,'west')
stair(f,'east',[980,420,155,70],[980,455],east)
place(f,'F-registration',[535,665,140,70],south,'south',label='Registration Desk',type='facility',facility='registration',aliases=['Registration'])
place(f,'F-101',[675,665,150,70],south,'south')
place(f,'F-102',[825,665,105,70],south,'south')
entry(f,'main',[245,780],south,'Main Auditorium entrance')
entry(f,'registration',[605,780],south,'Registration entry')
plans.append(f)

f,top,west,east,south=f_circulation('F-second','Second Floor',2)
f['areas']=[dict(label='Indoor play area below',box=[20,115,450,620],kind='open'),
            dict(label='Courtyard below',box=[555,275,350,365],kind='open')]
for id,box in [('F-211',[535,115,95,95]),('F-210',[730,115,100,95]),('F-209',[830,115,100,95]),
               ('F-208',[930,115,205,95])]: place(f,id,box,top,'south')
stair(f,'north',[630,115,100,95],[680,210],top)
for id,box in [('F-207',[980,255,155,95]),('F-206',[980,350,155,100]),('F-205',[980,520,155,150]),
               ('F-204',[980,670,155,65])]: place(f,id,box,east,'west')
stair(f,'east',[980,450,155,70],[980,485],east)
for id,box in [('F-201',[535,665,140,70]),('F-202',[675,665,150,70]),('F-203',[825,665,105,70])]:
    place(f,id,box,south,'south')
plans.append(f)
for shaft in ('north','east'): link(plans[0],f'F-first:stair:{shaft}',f'F-second:stair:{shaft}')

f=plan('F-ground','F','Ground Floor',0,650)
west=vertical(f,'west',[150,20,30,340])
mid=horizontal(f,'canteen',[180,310,440,50],'Canteen passage')
east=horizontal(f,'dining',[620,310,320,50])
entryway=vertical(f,'entry',[540,360,80,235],'Entry')
left=vertical(f,'wash',[180,360,40,235])
for a,b,p in [(west,mid,[180,335]),(mid,east,[620,335]),(mid,entryway,[580,360]),(mid,left,[200,360])]: join(f,a,b,p)
for id,box,side,cor,opts in [
 ('F-001',[220,20,550,290],'south',east,dict(type='facility',facility='canteen',hall='Canteen',aliases=['Canteen'])),
 ('F-003',[20,80,130,230],'east',west,{}),('F-002',[220,360,320,190],'north',mid,{}),
 ('F-dining-hall',[620,360,320,190],'north',east,dict(label='Dining Hall',type='hall',facility='canteen')),
 ('F-kitchen',[770,20,170,150],'south',east,dict(label='Kitchen',type='facility',confirmed=False)),
 ('F-pantry',[770,170,90,140],'south',east,dict(label='Pantry',type='facility',confirmed=False)),
 ('F-store',[860,170,80,140],'south',east,dict(label='Store',type='facility',confirmed=False))]:
    if id in ('F-kitchen','F-pantry','F-store'): continue
    place(f,id,box,cor,side,**opts)
for id,box in [('F-ground-toilet-1',[20,20,130,30]),('F-ground-toilet-2',[20,50,130,30])]:
    place(f,id,box,west,'east',label='Toilet',type='facility',facility='toilet')
place(f,'F-ground-toilet-3',[140,470,40,80],left,'east',label='Toilet',type='facility',facility='toilet')
stair(f,'central',[440,360,100,190],[540,455],entryway)
entry(f,'main',[580,595],entryway,'Canteen entry')
entry(f,'dining',[780,360],east,'Dining Hall entry')
plans.append(f)
# The ground-floor stair is printed, but the matching shaft is not identifiable upstairs.
link(f,'F-ground:stair:central','F-first:stair:north',confirmed=False)

# C Block: rooms south of the hallway, stairs at each end.
for level,word,num in [(1,'first',2),(2,'second',3)]:
    f=plan('C-'+word,'C',word.title()+' Floor',level,480)
    c=horizontal(f,'hallway',[80,115,1040,60],'Hallway')
    p=vertical(f,'passage',[230,40,65,75])
    join(f,c,p,[262,115])
    for shaft,x in [('west',20),('east',1120)]:
        stair(f,shaft,[x,55,60,120],[x+60 if shaft=='west' else x,145],c)
    row=[(80,215),(380,245),(625,245),(870,250)] if level==1 else [(295,205),(500,205),(705,205),(910,210)]
    for i,(x,w) in enumerate(row):
        id=f'C-{num}0{i+1}'
        names=['Software Lab-1','Software Lab-2','Software Lab-3','Networking Lab']
        if level==1:
            # The first floor is numbered from the east toward the west.
            id=f'C-20{4-i}'
            name=names[3-i]
            place(f,id,[x,175,w,265],c,'north',type='lab',hall=name,aliases=[name])
        else: place(f,id,[x,175,w,265],c,'north')
    if level==1:
        place(f,'C-itms',[295,175,85,130],c,'north',label='ITMS',type='facility')
        entry(f,'h-passage',[262,40],p,'Passage to H Block')
    else: f['areas'].append(dict(label='',box=[80,175,215,265],kind='open'))
    plans.append(f)

# G Block's angled north wing is straightened into a row on the schematic grid.
# The order of the rooms and the passage along their doors are preserved.
def g_base(word,level):
    f=plan('G-'+word,'G',word.title()+' Floor',level,840)
    wing=horizontal(f,'wing',[25,150,570,45],'Verandah')
    neck=vertical(f,'neck',[560,195,55,365])
    main=horizontal(f,'main',[300,560,835,50])
    join(f,wing,neck,[587.5,195]); join(f,neck,main,[587.5,560])
    return f,wing,neck,main

f,wing,neck,main=g_base('ground',0)
for id,box in [('G-106(a)',[25,105,55,45]),('G-106',[80,40,180,110]),('G-107',[260,40,300,110])]:
    place(f,id,box,wing,'south')
stair(f,'wing',[25,40,55,65],[50,150],wing)
for id,box,side,opts in [
 ('G-104(a)',[430,300,130,260],'east',dict(type='lab',hall='Material Testing Lab-1')),
 ('G-104(b)',[615,300,130,260],'west',{}),
 ('G-101',[800,420,130,140],'south',{}),
 ('G-103(a)',[560,610,90,180],'north',{}),('G-103',[650,610,130,180],'north',{}),
 ('G-102',[850,610,285,180],'north',dict(type='lab',hall='Geotechnical Engineering Laboratory'))]:
    place(f,id,box,neck if id.startswith('G-104') else main,side,**opts)
outer=vertical(f,'exit-access',[265,300,35,310],'Exit access')
place(f,'G-105',[300,350,130,190],outer,'west')
join(f,outer,main,[300,585],False)
lobby=vertical(f,'lobby',[780,610,70,210],'Entrance lobby')
join(f,main,lobby,[815,610])
stair(f,'central',[745,420,35,140],[762,560],main)
stair(f,'east',[1070,480,65,80],[1100,560],main)
entry(f,'main',[815,820],lobby,'Main entry / porch')
f['labels'].append(dict(label='G-104',point=[587.5,545]))
plans.append(f)

for word,level,prefix in [('first',1,2),('second',2,3),('third',3,4)]:
    f,wing,neck,main=g_base(word,level)
    for i,(x,w) in enumerate([(25,135),(160,135),(295,135),(430,130)]):
        number=14-i if prefix in (3,4) else 14-i
        id=f'G-{prefix}{number:02d}'
        name='Staff Room' if i==0 and level>1 else 'PG Lecture Hall' if i in (1,2) and level>1 else 'UG Lecture Hall' if i==3 and level>1 else None
        place(f,id,[x,40,w,110],wing,'south',type='hall' if name and i else 'room',hall=name)
    stair(f,'wing',[560,95,55,100],[560,172.5],wing)
    # A small room beside the wing lobby is shown on each sheet.
    place(f,f'G-{prefix}10',[615,195,65,55],neck,'west')
    numbers=(6,5,7,8) if level==1 else (7,6,8,9)
    for id,box,side,name in [
      (f'G-{prefix}{numbers[0]:02d}',[430,300,130,125],'east','Lecture Hall' if level>1 else None),
      (f'G-{prefix}{numbers[1]:02d}',[430,425,130,135],'east','Lecture Hall' if level>1 else None),
      (f'G-{prefix}{numbers[2]:02d}',[615,300,130,125],'west','Lecture Hall' if level>1 else None),
      (f'G-{prefix}{numbers[3]:02d}',[615,425,130,135],'west','Elective / Tutorial' if level==2 else 'Lecture Hall' if level==3 else None)]:
        place(f,id,box,neck,side,type='hall' if name else 'room',hall=name)
    if level<3:
        for id,box,side,opts in [
          (f'G-{prefix}01',[800,420,130,140],'south',dict(hall='Reception') if level==2 else {}),
          (f'G-{prefix}04',[850,610,285,180],'north',dict(type='hall',hall='Visvesvaraya Hall',aliases=['Visveswaraya Hall']) if level==2 else dict(type='lab',hall='Pavement Engineering Laboratory'))]:
            place(f,id,box,main,side,**opts)
        if level==1:
            place(f,'G-203',[745,610,105,180],main,'north')
            place(f,'G-204(b)',[560,610,90,180],main,'north')
            place(f,'G-204(a)',[650,610,95,180],main,'north')
        else:
            place(f,'G-305',[560,610,185,180],main,'north',type='hall',hall='Drawing Hall')
            for id,x in [('G-302',945),('G-303',995)]:
                place(f,id,[x,500,50,60],main,'south',type='facility',facility='toilet',label=id)
        stair(f,'central',[745,420,55,140],[770,560],main)
        stair(f,'east',[1070,480,65,80],[1100,560],main)
        if level==2:
            entry(f,'mech-passage',[1135,585],main,'Passage to Mechanical Block')
            entry(f,'main-passage',[1100,585],main,'Passage to Main Block')
    else:
        stair(f,'central',[745,490,55,70],[770,560],main)
        stair(f,'east',[1070,480,65,80],[1100,560],main)
        entry(f,'mech-passage',[1135,585],main,'Passage to Mechanical Block')
        f['areas']=[dict(label='Roof terrace',box=[800,610,335,170],kind='open')]
    plans.append(f)
gplans=[f for f in plans if f['block']=='G']
for lower,upper in zip(gplans,gplans[1:]):
    for shaft in ('wing','central','east'):
        link(lower,f"{lower['id']}:stair:{shaft}",f"{upper['id']}:stair:{shaft}")

# H basement, basement minus one, and ground.
f=plan('H-basement','H','Basement',-2,700)
c=horizontal(f,'entrance-hall',[30,475,770,45],'Entrance hall')
e=vertical(f,'entry',[700,520,55,145])
join(f,c,e,[727.5,520])
place(f,'H-001',[30,30,500,445],c,'south')
for id,x,w in [('H-001(d)',30,100),('H-001(c)',130,100),('H-001(b)',230,150),('H-001(a)',380,150)]:
    # Subdivisions are printed within the entrance-side strip of H-001.
    place(f,id,[x,520,w,65],c,'north')
place(f,'H-002',[755,520,145,95],e,'west',type='lab',hall='C.N.C Lab')
place(f,'H-003',[755,615,145,50],e,'west')
stair(f,'entry',[700,425,55,50],[727.5,475],c)
entry(f,'main',[727.5,665],e,'Basement entry')
plans.append(f)

f=plan('H-basement-1','H','Basement-1',-1,720)
c=horizontal(f,'passage',[30,245,940,50])
e=vertical(f,'c-passage',[970,245,55,250])
join(f,c,e,[970,270])
for id,box,cor,side,opts in [
 ('H-304',[30,85,100,160],c,'south',{}),('H-302(b)',[130,85,40,160],c,'south',{}),
 ('H-302(a)',[170,85,115,160],c,'south',dict(type='lab',hall='Dynamics Lab')),
 ('H-303',[30,295,100,160],c,'north',{}),('H-301(b)',[130,295,115,160],c,'north',{}),
 ('H-301(a)',[245,295,40,160],c,'north',dict(type='lab',hall='Vaimanika Aero Innovation Lab')),
 ('H-306',[330,295,130,160],c,'north',{}),('H-307',[460,295,130,160],c,'north',{}),
 ('H-308',[590,295,120,160],c,'north',{}),('H-309',[710,295,45,65],c,'north',dict(hall='Staff Room')),
 ('H-310',[755,295,85,160],c,'north',{}),
 ('H-311',[840,295,130,160],c,'north',{})]:
    place(f,id,box,cor,side,**opts)
stair(f,'west',[285,180,45,65],[307.5,245],c)
stair(f,'east',[900,180,70,65],[935,245],c)
spur=vertical(f,'stair-access',[285,295,45,365])
join(f,c,spur,[307.5,295])
place(f,'H-305',[330,510,120,150],spur,'west')
entry(f,'c-passage',[997.5,495],e,'Passage to C Block')
plans.append(f)

f=plan('H-ground','H','Ground Floor',0,540)
f['viewBox'][2]=1300
f['areas'].append(dict(label='',box=[30,60,255,190],kind='open'))
c=horizontal(f,'passage',[30,300,1250,50])
e=vertical(f,'entry-lobby',[285,350,55,160],'Entrance lobby')
join(f,c,e,[312.5,350])
for id,box,cor,side,opts in [
 ('H-101',[340,120,270,180],c,'south',dict(type='lab',hall='Heat Engines Lab')),
 ('H-102',[745,120,300,180],c,'south',dict(type='lab',hall='Fluid Mechanics and Machines Lab')),
 ('H-103',[30,250,255,50],c,'south',{}),
 ('H-104',[225,390,60,60],e,'east',{}),('H-105',[225,450,60,60],e,'east',{}),
 ('H-C-003',[1090,235,60,65],c,'south',dict(label='C-003')),
 ('H-C-004',[1150,120,130,180],c,'south',dict(label='C-004'))]:
    place(f,id,box,cor,side,**opts)
stair(f,'west',[285,235,55,65],[312.5,300],c)
stair(f,'east',[1045,235,45,65],[1067.5,300],c)
entry(f,'main',[312.5,510],e,'Entrance lobby entry')
entry(f,'g-passage',[30,325],c,'Passage to G Block')
plans.append(f)
hp=[f for f in plans if f['block']=='H']
for shaft in ('west','east'): link(hp[1],f'H-basement-1:stair:{shaft}',f'H-ground:stair:{shaft}')
link(hp[0],'H-basement:stair:entry','H-basement-1:stair:east',confirmed=False)

f=plan('K-ground','K','Ground Floor',0,330)
c=horizontal(f,'passage',[30,250,1135,55])
f['areas'].append(dict(label='',box=[100,50,600,200],kind='open'))
place(f,'K-02',[825,50,265,200],c,'south')
stair(f,'west',[30,50,70,200],[65,250],c)
stair(f,'east',[1090,50,75,200],[1125,250],c)
# The toilet opens onto the short rear passage.
rear=vertical(f,'rear',[765,100,60,150])
join(f,c,rear,[795,250])
place(f,'K-toilet',[700,50,65,100],rear,'east',label='Toilet',type='facility',facility='toilet')
entry(f,'passage',[30,277.5],c,'Passage access')
plans.append(f)

cf=next(f for f in plans if f['id']=='C-first')
for shaft in ('west','east'): link(cf,f'C-first:stair:{shaft}',f'C-second:stair:{shaft}')

# The two workshops share the long passage shown on the paired sheet.
for block,label,main in [('D','Engineering Workshop','D-07'),('E','Electrical Workshop','E-11')]:
    f=plan(block+'-ground',block,'Ground Floor',0,330)
    c=horizontal(f,'passage',[30,255,1135,55],'3 m wide passage')
    if block=='D':
        names=['Welding','Smithy','Foundry','Carpentry','Staff','Fittings','Sheet Metal','Store',main]
    else: names=['Power Systems Lab','Digital Lab','Staff','Store','Drives Lab',main]
    widths=([100,95,135,125,120,100,100,100,255] if block=='D' else [190,210,120,75,170,370])
    x=30
    for name,w in zip(names,widths):
        id=name if name==main else block+'-'+name.lower().replace(' ','-')
        place(f,id,[x,35,w,220],c,'south',label=name,type='lab' if 'Lab' in name or name==main else 'facility',
              hall=('Electrical Workshop' if block=='D' else 'Electrical Machines Lab') if name==main else None)
        x+=w
    place(f,block+'-toilet',[0,255,30,55],c,'east',label='Toilet',type='facility',facility='toilet')
    entry(f,'ramp',[1165,282.5],c,'Ramp entry')
    plans.append(f)

for f in plans:
    write(root/'floors'/f"{f['id']}.json",f)

campus=json.loads((root/'campus.json').read_text(encoding='utf-8'))
byentry={e['block']:e for e in campus['entries']}
for block,floor_entry in [('F','F-first:entry:main'),('G','G-ground:entry:main'),('H','H-ground:entry:main'),
                          ('D','D-ground:entry:ramp'),('E','E-ground:entry:ramp')]:
    byentry[block].update(floorEntry=floor_entry,confirmed=True)
byentry['K'].update(floorEntry='K-ground:entry:passage',confirmed=False)
campus['entries'].append(dict(id='campus:F:ground-entry',block='F',point=cp(984,511),road='e2',
                              floorEntry='F-ground:entry:main',confirmed=True))
campus['passages'] += [
    dict(**{'from':'C-first:entry:h-passage','to':'H-basement-1:entry:c-passage','type':'passage','confirmed':True}),
    dict(**{'from':'H-ground:entry:g-passage','to':'G-ground:entry:main','type':'passage','confirmed':True})]
write(root/'campus.json',campus)
