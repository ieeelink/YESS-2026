from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
Image.MAX_IMAGE_PIXELS=None
font=ImageFont.truetype('arial.ttf',16)
for page,name,box in [(16,'H-east',(1400,405,1745,700)),(16,'H-entry',(70,650,530,1060)),
                      (5,'C-services',(395,780,735,1235)),(15,'H-terrace',(145,845,560,1180)),
                      (7,'F-courtyard',(845,460,1250,1030)),(8,'F-balcony',(830,330,1240,1010)),
                      (12,'G-second-services',(860,780,1325,980)),(7,'F-first-rooms',(970,340,1220,490)),
                      (8,'F-second-changing',(990,330,1230,475))]:
    s=9362/1900; x,y,X,Y=box
    with Image.open(f'tmp/pdfs/venue-plans-200/page-{page:02}.png') as im:
        out=im.crop(tuple(round(v*s) for v in box)).convert('RGB')
    d=ImageDraw.Draw(out,'RGBA')
    for v in range((x//20+1)*20,X,20):
        px=round((v-x)*s);d.line((px,0,px,out.height),fill=(0,80,255,55),width=2);d.text((px+2,3),str(v),font=font,fill=(0,60,200,255))
    for v in range((y//20+1)*20,Y,20):
        py=round((v-y)*s);d.line((0,py,out.width,py),fill=(0,80,255,55),width=2);d.text((2,py+2),str(v),font=font,fill=(0,60,200,255))
    out.thumbnail((1800,1400));out.save(f'tmp/plan-views/{name}.png')
