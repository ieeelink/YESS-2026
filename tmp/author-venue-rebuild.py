"""Hand-entered schematic coordinates from the 150 dpi reference rasters.

This is a one-time authoring aid. The JSON plans it writes are the maintained
source. No PDF geometry or image pixels are extracted by this script.
"""
import json
from pathlib import Path

root = Path('src/venues/data')
(root / 'floors').mkdir(parents=True, exist_ok=True)

def write(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')

def plan(id, block, label, level, height):
    return dict(id=id, block=block, label=label, level=level, viewBox=[0,0,1200,height],
                rooms=[], toilets=[], facilities=[], corridors=[], stairs=[], lifts=[],
                entries=[], joins=[], connections=[], areas=[], labels=[])

def corridor(f, name, box, spine, label):
    key=f"{f['id']}:{name}"
    f['corridors'].append(dict(id=key,box=box,spine=spine,label=label))
    return key

def room(f, id, box, passage, side, *, label=None, type='room', hall=None, aliases=None, facility=None, note=None, confirmed=True):
    x,y,w,h=box
    # Doors face the labelled passage. The offset follows the door side on the plan.
    if side=='south': door=[x+w*.75,y+h]
    elif side=='north': door=[x+w*.75,y]
    elif side=='east': door=[x+w,y+h*.75]
    elif side=='west': door=[x,y+h*.75]
    else: raise ValueError(side)
    item=dict(id=id,label=label or id,type=type,box=box,door=door,corridor=passage,confirmed=confirmed)
    if hall: item['hallName']=hall
    if aliases: item['aliases']=aliases
    if facility: item['facility']=facility
    if note: item['note']=note
    f['toilets' if facility=='toilet' else 'facilities' if facility else 'rooms'].append(item)

def stair(f, shaft, box, point, passage=None, lift=False):
    item=dict(id=f"{f['id']}:{'lift' if lift else 'stair'}:{shaft}",shaft=shaft,box=box,point=point)
    if passage: item['corridor']=passage
    f['lifts' if lift else 'stairs'].append(item)
    return item['id']

def entry(f, name, point, passage, label):
    key=f"{f['id']}:entry:{name}"
    f['entries'].append(dict(id=key,point=point,corridor=passage,label=label,confirmed=True))
    return key

plans=[]
for level in (0,2):
    f=plan('A-ground' if level==0 else 'A-second','A','Ground Floor' if level==0 else 'Second Floor',level,260)
    main=corridor(f,'verandah',[45,118,980,38],[[45,137],[1025,137]],'Verandah')
    lobby=corridor(f,'lobby',[495,100,90,18],[[540,100],[540,118]],'Lobby')
    f['joins'].append(dict(a=main,b=lobby,point=[540,118],confirmed=True))
    for shaft,box,point,passage in [
        ('west',[45,156,50,62],[70,156],main),
        ('centre',[515,30,50,70],[540,100],lobby),
        ('east',[985,156,40,62],[1005,156],main)]:
        stair(f,shaft,box,point,passage)
    if level==0:
        for id,x,right in [('A-108',95,182),('A-106',182,269),('A-104',269,354),('A-104-2',354,440),('A-102',440,495),
                           ('A-101',585,642),('A-103',642,727),('A-105',727,813),('A-107',813,899),('A-109',899,985)]:
            room(f,id,[x,30,right-x,88],main,'south',label='A-104' if id=='A-104-2' else id,
                 note='A-104 appears twice on the plan.' if id.startswith('A-104') else None)
        room(f,'A-110',[45,89,50,29],main,'south',type='facility',facility='toilet',aliases=['Toilet'])
        room(f,'A-staff-toilet',[985,89,40,29],main,'south',label='Staff Toilet',type='facility',facility='toilet')
        porch=corridor(f,'porch',[495,156,90,62],[[540,156],[540,218]],'Porch')
        f['joins'].append(dict(a=main,b=porch,point=[540,156],confirmed=True))
        entry(f,'porch',[540,218],porch,'Porch / main entry')
        entry(f,'west',[70,156],main,'West stair exit')
        annex=corridor(f,'annex',[1025,118,69,38],[[1025,137],[1094,137]],'Annex passage')
        f['viewBox'][2]=1240
        annex2=corridor(f,'annex-east',[1094,118,120,30],[[1094,133],[1214,133]],'Annex passage')
        f['joins'] += [dict(a=main,b=annex,point=[1025,137],confirmed=True),dict(a=annex,b=annex2,point=[1094,133],confirmed=True)]
        room(f,'A-101A',[1045,156,49,62],annex,'north')
        room(f,'A-105A1',[1094,82,60,36],annex2,'south')
        room(f,'A-106A',[1154,82,60,36],annex2,'south')
        room(f,'A-105A2',[1094,148,120,70],annex2,'north')
        f['labels']=[dict(label='Reception',point=[572,109])]
    else:
        for id,x,right in [('A-308',95,182),('A-306',182,269),('A-304(b)',269,354),('A-304(a)',354,440),('A-302',440,495),
                           ('A-301',585,642),('A-303',642,813),('A-305',813,899),('A-307',899,985)]:
            room(f,id,[x,30,right-x,88],main,'south',label='A0307' if id=='A-307' else id,
                 type='lab' if id=='A-303' else 'room',hall='Physics Lab & Chemistry Lab' if id=='A-303' else None,
                 aliases=['A0307'] if id=='A-307' else None)
        for id,x,w in [('A-310',45,50),('A-309',985,40)]:
            room(f,id,[x,89,w,29],main,'south',type='facility',facility='toilet',aliases=['Toilet'])
        room(f,'A-vice-principal',[495,156,90,62],main,'north',label='Vice Principal',type='facility')
        room(f,'A-second-cooler',[0,118,45,38],main,'east',label='Cooler',type='facility',facility='water',aliases=['Drinking water'])
    plans.append(f)

first=plan('A-first','A','First Floor',1,260)
for shaft,box,point in [('west',[45,156,50,62],[70,156]),('centre',[515,30,50,70],[540,100]),('east',[985,156,40,62],[1005,156])]:
    stair(first,shaft,box,point)
plans.append(first)

def bplan(id,label,level):
    f=plan(id,'B',label,level,650)
    west=corridor(f,'west',[230,96,42,372],[[251,96],[251,468]],'West verandah')
    east=corridor(f,'east',[928,96,42,372],[[949,96],[949,468]],'East verandah')
    south=corridor(f,'south',[125,430,950,38],[[125,449],[1075,449]],'South verandah')
    for side,p in [(west,[251,449]),(east,[949,449])]: f['joins'].append(dict(a=side,b=south,point=p,confirmed=True))
    for shaft,box,point,p in [
        ('north-west',[180,50,92,46],[251,96],west),('north-east',[928,50,92,46],[949,96],east),
        ('south-west',[190,468,40,82],[210,468],south),('centre',[550,468,40,82],[570,468],south),
        ('south-east',[970,468,40,82],[990,468],south)]: stair(f,shaft,box,point,p)
    stair(f,'north-east-lift',[885,50,43,46],[928,96],east,True)
    return f,west,east,south

def wing(f,p,outer,inner,east=False):
    outerx=970 if east else 125
    innerx=845 if east else 272
    for id,y,h in outer:
        room(f,id,[outerx,y,105,h],p,'west' if east else 'east')
    for id,y,h in inner:
        room(f,id,[innerx,y,83 if east else 85,h],p,'east' if east else 'west')

def south_rooms(f,p,items):
    for id,x,right,opts in items:
        room(f,id,[x,468,right-x,125],p,'north',**opts)

g,w,e,s=bplan('B-ground','Ground Floor',0)
wing(g,w,[('B-113',96,112),('B-111',208,100),('B-109',308,122)], [('B-115',208,100),('B-117',308,122)])
wing(g,e,[('B-112',96,112),('B-110',253,55),('B-108',308,122)], [('B-114(a)',208,43),('B-114',251,57),('B-116',308,122)],True)
room(g,'B-110(a)',[970,208,38,45],e,'west',label='B-110a')
south_rooms(g,s,[('B-105(a)',230,315,{}),('B-105(b)',315,400,{}),('B-102',400,485,{}),('B-101',485,550,{}),
                 ('B-100',590,685,{}),('B-103',685,770,{}),('B-104',770,970,dict(type='hall',hall='Shannon Hall',aliases=['Shanon Hall','Shannon']))])
for id,x,label in [('B-107',125,'B-107'),('B-ground-gents-toilet',1010,"Gents’ Toilet")]: room(g,id,[x,468,65,65],s,'north',label=label,type='facility',facility='toilet',aliases=['Toilet'])
entry(g,'south-west',[210,449],s,'South-west entry')
g['areas']=[dict(label='Basketball court',box=[430,128,340,175],kind='court'),dict(label='OAT',box=[552,355,112,75],kind='open')]
plans.append(g)

f,w,e,s=bplan('B-first','First Floor',1)
wing(f,w,[('B-213',96,112),('B-211',208,100),('B-209',308,122)],[('B-215(a)',208,44),('B-215',252,56),('B-217',308,122)])
wing(f,e,[('B-212',96,112),('B-210',208,100),('B-208',308,122)],[('B-214(a)',208,44),('B-214',252,56),('B-216',308,122)],True)
south_rooms(f,s,[('B-205(a)',230,315,{}),('B-205',315,400,{}),('B-203',400,485,{}),('B-201',485,550,{}),
                 ('B-200',590,640,{}),('B-200(a)',640,685,{}),('B-202',685,770,{}),('B-204',770,970,{})])
for id,x in [('B-207',125),('B-206',1010)]: room(f,id,[x,468,65,65],s,'north',type='facility',facility='toilet',aliases=['Toilet'])
f['areas']=[dict(label='Terrace',box=[550,355,110,75],kind='open')]
plans.append(f)

f,w,e,s=bplan('B-second','Second Floor',2)
wing(f,w,[('B-313',96,112),('B-311(a)',208,47),('B-311(b)',255,23),('B-311',278,30),('B-309',308,122)],
     [('B-315',208,50),('B-315-2',258,50),('B-317',308,122)])
next(r for r in f['rooms'] if r['id']=='B-315-2').update(label='B-315',note='B-315 is printed twice in the west wing.')
wing(f,e,[('B-312',96,112),('B-310(a)',208,50),('B-310',258,50),('B-308',308,122)],[('B-314',208,100),('B-316',308,122)],True)
south_rooms(f,s,[('B-305(a)',230,315,{}),('B-305',315,400,{}),('B-303',400,485,dict(type='hall',hall='Aryabhata Hall',aliases=['Aryabhatta Hall'])),
                 ('B-301',485,550,{}),('B-300',590,640,{}),('B-300(a)',640,685,{}),('B-302',685,770,{}),
                 ('B-304(a)',770,970,dict(type='hall',hall='Pascal Hall',aliases=['Pascal Hall']))])
for id,x in [('B-307',125),('B-306',1010)]: room(f,id,[x,468,65,65],s,'north',type='facility',facility='toilet',aliases=['Toilet'])
plans.append(f)

f=plan('B-basement','B','Basement',-1,300)
p=corridor(f,'parking',[130,105,330,40],[[130,125],[460,125]],'Parking access')
l=corridor(f,'lobby',[460,105,240,40],[[460,125],[700,125]],'Lobby')
i=corridor(f,'iedc',[700,105,320,40],[[700,125],[1020,125]],'IEDC access')
f['joins']=[dict(a=p,b=l,point=[460,125],confirmed=True),dict(a=l,b=i,point=[700,125],confirmed=True)]
for id,box,side in [('A-004',[460,145,55,85],'north'),('A-005',[515,145,65,85],'north'),('A-002',[580,145,120,85],'north'),('A-003',[580,60,120,45],'south')]: room(f,id,box,l,side)
room(f,'B-basement-parking',[220,145,240,135],p,'north',label='Parking',type='facility')
room(f,'B-basement-iedc',[800,145,150,135],i,'north',label='Innovation and Entrepreneurship Development Centre',type='facility',aliases=['IEDC'])
for shaft,box,point,cor in [('south-west',[175,145,45,85],[197,145],p),('centre',[515,60,45,45],[537,105],l),('south-east',[975,145,45,85],[997,145],i)]:
    stair(f,shaft,box,point,cor)
plans.append(f)

byid={f['id']:f for f in plans}
for lower,upper,shafts in [('A-ground','A-first',['west','centre','east']),('A-first','A-second',['west','centre','east']),
                           ('B-basement','B-ground',['south-west','centre','south-east']),
                           ('B-ground','B-first',['north-west','north-east','south-west','centre','south-east']),
                           ('B-first','B-second',['north-west','north-east','south-west','centre','south-east'])]:
    for shaft in shafts: byid[lower]['connections'].append(dict(from_=f'{lower}:stair:{shaft}',to=f'{upper}:stair:{shaft}',type='stair',confirmed=True))
for lower,upper in [('B-ground','B-first'),('B-first','B-second')]:
    byid[lower]['connections'].append(dict(from_=f'{lower}:lift:north-east-lift',to=f'{upper}:lift:north-east-lift',type='lift',confirmed=True))
for f in plans:
    for c in f['connections']: c['from']=c.pop('from_')
    write(root/'floors'/f"{f['id']}.json",f)

# Campus coordinates are measured on the campus raster and reduced to a
# 1000-wide schematic grid. Road junctions are shared by all road polylines.
def cp(x,y): return [round(x*1000/1295,2),round(y*1080/1400,2)]
blocks=[
 ('A','Chaithanya',[(295,410),(590,224),(635,280),(354,488)]),
 ('B','Thejus',[(415,491),(468,494),(497,475),(559,565),(686,482),(621,392),(650,373),(741,505),(530,642)]),
 ('C','Nalanda',[(218,552),(255,514),(363,592),(319,636)]),
 ('D','Engineering Workshop',[(351,898),(470,725),(503,762),(383,940)]),
 ('E','Electrical Lab',[(260,830),(398,651),(435,689),(298,868)]),
 ('F','Olympia',[(774,421),(914,338),(984,511),(819,575)]),
 ('G','Nirmithi',[(148,1025),(205,979),(278,958),(365,915),(394,966),(270,1090),(150,1085)]),
 ('H','Yantra',[(145,865),(239,736),(282,780),(190,906)]),
 ('K','Takshashila',[(54,724),(158,618),(198,657),(92,760)])]
points={
 'gate':(523,1200),'m1':(510,1080),'m2':(492,950),'m3':(521,829),'m4':(551,698),'m5':(593,620),
 'm6':(653,566),'m7':(707,532),'m8':(755,540),'m9':(790,585),'e1':(868,600),'e2':(1032,601),
 'e3':(1097,667),'e4':(1135,820),'e5':(1148,1000),'e6':(1176,1170),'e7':(1205,1260),
 'n1':(772,484),'n2':(746,390),'n3':(702,290),'n4':(646,213),'n5':(597,182),'n6':(527,200),
 'n7':(436,247),'n8':(342,307),'n9':(275,390),'n10':(260,474),
 'w1':(190,533),'w2':(106,653),'w-bend':(44,735),'w3':(62,759),'w4':(78,840),'w5':(95,987),
 'w6':(104,1080),'w7':(152,1128),'w8':(275,1108),'w9':(384,1023),'w10':(458,944),'w11':(503,880),
 'c1':(330,526),'c2':(391,590),'c3':(470,660),
 'court1':(508,446),'court2':(438,481),'court3':(400,478),'court4':(355,515),'court-end':(548,473),
 'garden':(783,263),'chapel':(720,240),'office':(647,242)}
paths=[
 ('main',['gate','m1','m2','m3','m4','m5','m6','m7','m8','m9','e1','e2','e3','e4','e5','e6','e7'],True),
 ('north-loop',['m8','n1','n2','n3','n4','n5','n6','n7','n8','n9','n10'],True),
 ('west-loop',['n10','w1','w2','w-bend','w3','w4','w5','w6','w7','w8','w9','w10','w11','m3'],True),
 ('cross',['n10','c1','c2','c3','m4'],True),
 ('court-access',['court-end','court1','court2','court3','court4','c1'],False),
 ('garden-access',['n3','garden'],False),('chapel-access',['n3','chapel'],False),('office-access',['n4','office'],False)]
entries=[('A',(354,488),'c1','A-ground:entry:west',True),('B',(530,642),'m5','B-ground:entry:south-west',True),
 ('C',(218,552),'w1',None,False),('D',(383,940),'w10',None,False),('E',(398,651),'c2',None,False),
 ('F',(984,511),'e2',None,False),('G',(148,1025),'w6',None,False),('H',(190,906),'w5',None,False),('K',(92,760),'w4',None,False)]
campus=dict(viewBox=[0,0,1000,1080],blocks=[dict(id=id,name=name,polygon=[cp(*p) for p in poly]) for id,name,poly in blocks],
    junctions=[dict(id=id,point=cp(*p)) for id,p in points.items()],roads=[dict(id=id,nodes=nodes,confirmed=ok) for id,nodes,ok in paths],
    entries=[dict(id=f'campus:{id}:entry',block=id,point=cp(*p),road=road,confirmed=ok,**({'floorEntry':floor} if floor else {})) for id,p,road,floor,ok in entries],
    landmarks=[dict(id=id,label=label,point=cp(*points[road]),road=road,confirmed=True,**({'aliases':alias} if alias else {})) for id,label,road,alias in [
        ('campus:gate','Main Gate','gate',['MBCET Main Gate']),('campus:oat','OAT','court-end',['Basketball court']),
        ('campus:ground','Mar Ivanios Ground','m9',[]),('campus:garden','Botanical Garden','garden',[]),
        ('campus:chapel','J Chapel','chapel',['J Block Chapel']),('campus:office','Management Office','office',[])]],
    passages=[{'from':'A-second:stair:west','to':'B-second:stair:north-west','type':'passage','confirmed':True}])
label_points={'A':(465,354),'B':(578,550),'C':(290,578),'D':(425,818),'E':(353,752),
              'F':(879,461),'G':(281,1021),'H':(216,814),'K':(121,695)}
for block in campus['blocks']: block['labelPoint']=cp(*label_points[block['id']])
landmark_labels={'campus:gate':(523,1175),'campus:oat':(548,473),'campus:ground':(955,865),
                 'campus:garden':(840,315),'campus:chapel':(730,220),'campus:office':(615,198)}
for landmark in campus['landmarks']: landmark['labelPoint']=cp(*landmark_labels[landmark['id']])
campus['features']=[dict(kind=kind,polygon=[cp(*p) for p in polygon]) for kind,polygon in [
    ('pond',[(531,960),(559,951),(577,965),(578,994),(553,1014),(527,1002),(523,977)]),
    ('parking',[(530,1020),(612,1012),(661,1067),(575,1128),(530,1110)]),
    ('ground',[(838,622),(896,590),(976,617),(1046,738),(1090,1033),(1062,1114),(913,1134),(852,1049),(809,745)]),
    ('garden',[(785,273),(826,287),(900,339),(856,367),(803,323)]),
    ('court',[(498,465),(555,426),(598,472),(541,514)])]]
write(root/'campus.json',campus)
