import json
from PIL import Image, ImageDraw
routes = json.load(open('tmp/pdf-review/routes.json', encoding='utf-8'))
source = Image.open('tmp/pdf-review/campus-dark-preview.png').convert('RGB')
colors = ['#ff6b6b','#42d392','#ffd166','#bb86fc','#52d8ff','#ffad60']
cards=[]
for (name, paths), color in zip(routes.items(), colors):
    im=source.copy(); draw=ImageDraw.Draw(im)
    for path in paths:
        pts=[(round(x*im.width/1448),round(y*im.height/1339.24)) for x,y in path]
        if len(pts)>1: draw.line(pts,fill=color,width=7,joint='curve')
        for x,y in pts: draw.ellipse((x-4,y-4,x+4,y+4),fill=color,outline='white',width=1)
    draw.rectangle((0,0,140,24),fill='#111820'); draw.text((8,6),name,fill='white')
    cards.append(im.resize((450,420)))
contact=Image.new('RGB',(900,1260),'#121820')
for i,im in enumerate(cards): contact.paste(im,((i%2)*450,(i//2)*420))
contact.save('tmp/pdf-review/routes-contact.png')
