from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
out=Path('tmp/plan-views');out.mkdir(exist_ok=True)
font=ImageFont.truetype('arial.ttf',18)
for n in range(1,18):
    im=Image.open(f'tmp/venue-v2-reference/floor-{n:02}.preview.jpg').convert('RGB')
    d=ImageDraw.Draw(im,'RGBA')
    for x in range(0,im.width,50):
        d.line((x,0,x,im.height),fill=(30,90,200,75 if x%100==0 else 35),width=1)
        if x%100==0:
            for y in (225,750,1265): d.text((x+2,y),str(x),font=font,fill=(10,65,180,240),stroke_width=2,stroke_fill='white')
    for y in range(0,im.height,50):
        d.line((0,y,im.width,y),fill=(30,90,200,75 if y%100==0 else 35),width=1)
        if y%100==0:
            for x in (5,1800): d.text((x,y+2),str(y),font=font,fill=(10,65,180,240),stroke_width=2,stroke_fill='white')
    im.save(out/f'coords-{n:02}.png')
