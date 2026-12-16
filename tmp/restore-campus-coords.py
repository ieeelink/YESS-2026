import json
from pathlib import Path
file=Path('src/data/venues/nodes.json')
nodes=json.loads(file.read_text(encoding='utf8'))
positions={
 'A-campus-entry':(350,260),'B-campus-entry':(480,350),'C-campus-entry':(145,370),'F-campus-entry':(760,300),'G-campus-entry':(500,580),
 'D-campus-entry':(420,575),'E-campus-entry':(340,540),'H-campus-entry':(230,500),'K-campus-entry':(150,440),
 'campus-main-road-west':(110,427),'campus-main-road-north':(514,158),'campus-main-road-east':(913,450),'campus-main-road-gate':(115,645),'campus-main-gate':(112,675),
 'campus-mar-ivanios-ground':(1000,530),'campus-parking':(260,600),'campus-botanical-garden':(770,400),'campus-j-block-chapel':(661,240),'campus-management-office':(525,280),
 'campus-rain-water-harvesting':(670,675),'campus-security-cabin-main':(140,600),'campus-security-cabin-north':(520,155),'campus-power-house':(175,573),'campus-mother-mary-grotto':(120,700),
 'campus-oat':(555,485),'campus-road-center':(440,364),'campus-road-south-east':(630,516),'campus-road-south-west':(250,570),'campus-road-botanical':(716,226),
 'campus-road-H-G':(360,550),'campus-road-G-D':(430,565),'campus-road-D-C':(380,430),'campus-road-K-C':(190,420),'campus-road-C-B':(320,360),
 'campus-road-B-F':(660,330),'campus-road-F-ground':(850,460),'campus-road-ground-gate':(290,620),
 'campus-B-A-passage-b':(505,320),'campus-B-A-passage-a':(425,295),'campus-C-H-passage':(255,465)
}
for n in nodes:
    if n['id'] in positions: n['x'],n['y']=positions[n['id']]
    elif n.get('floorId') is None and (n['id'].startswith('campus-') or n['id'].endswith('-campus-entry')):
        if n['id']=='campus-main-road-gate': continue
        print('No restored schematic position:',n['id'])
file.write_text(json.dumps(nodes,indent=2)+'\n',encoding='utf8')
