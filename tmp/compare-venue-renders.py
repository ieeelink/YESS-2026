from PIL import Image, ImageOps, ImageDraw
from pathlib import Path

out=Path('tmp/venue-v2-review/comparisons')
out.mkdir(parents=True,exist_ok=True)
pages={'A-ground':1,'A-second':1,'A-first':1,'B-basement':4,'B-ground':4,'B-first':2,'B-second':3,
       'C-first':5,'C-second':5,'D-ground':6,'E-ground':6,'F-first':7,'F-second':8,'F-ground':9,
       'G-first':10,'G-ground':11,'G-second':12,'G-third':13,'H-basement':14,'H-basement-1':15,
       'H-ground':16,'K-ground':17}
for name,page in pages.items():
    source=Image.open(f'tmp/venue-v2-reference/floor-{page:02d}.preview.jpg').convert('RGB')
    map_image=Image.open(f'tmp/venue-v2-review/maps/{name}.png').convert('RGB')
    canvas=Image.new('RGB',(1600,600),'#111820')
    draw=ImageDraw.Draw(canvas)
    draw.text((12,8),f'{name} · source sheet {page}',fill='white')
    for image,box in [(source,(0,30,800,600)),(map_image,(800,30,1600,600))]:
        image.thumbnail((box[2]-box[0],box[3]-box[1]))
        canvas.paste(image,(box[0]+(box[2]-box[0]-image.width)//2,box[1]+(box[3]-box[1]-image.height)//2))
    canvas.save(out/f'{name}.jpg',quality=90)
