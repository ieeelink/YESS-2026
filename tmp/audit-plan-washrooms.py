import json, re
from pathlib import Path
measure=json.loads(Path('tmp/pdfs/venue-plans-200/review/measurements.json').read_text(encoding='utf8'))
wash=json.loads(Path('tmp/venue-plan-export/washrooms.json').read_text(encoding='utf8'))
for floor,m in measure.items():
    ws=[w for w in wash if w['floor']==floor]
    labels=[(s,r) for s,r in m['words'] if re.fullmatch(r"TOILETS?|W\\.?C\\.?|LADIES'?|GENTS'?|FEMALE|MALE|WASHROOM",s,re.I)]
    crop=m['crop']; unmatched=[]
    for s,r in labels:
        x=(r[0]+r[2])/2*9362/1900-crop[0]; y=(r[1]+r[3])/2*6623/1344-crop[1]
        if not any(a-35<=x<=a+w+35 and b-35<=y<=b+h+35 for item in ws for a,b,w,h in [item['planBox']]):
            unmatched.append((s,round((r[0]+r[2])/2),round((r[1]+r[3])/2)))
    print(floor, 'entries',len(ws),'tokens',len(labels),'unmatched',unmatched)
