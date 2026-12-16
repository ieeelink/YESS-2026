"""Compose full-size source/renderer comparisons after render-plan-verification.mjs."""
import json, sys
from pathlib import Path
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
root=Path(__file__).resolve().parents[1]
data=root/(sys.argv[1] if len(sys.argv)>1 else 'src/venues/data')
floors=data if (data/'A-ground.json').exists() else data/'floors'
out=root/'docs/verify'; out.mkdir(parents=True,exist_ok=True)
previews=root/'tmp/plan-views/verification'; previews.mkdir(parents=True,exist_ok=True)
selected=set(sys.argv[2].split(',')) if len(sys.argv)>2 else None
for file in sorted(floors.glob('[A-Z]-*.json')):
    if selected and file.stem not in selected: continue
    f=json.loads(file.read_text(encoding='utf8')); source=f.get('planSource')
    if not source: continue
    with Image.open(root/f"tmp/pdfs/venue-plans-200/page-{source['page']:02}.png") as page:
        plan=page.crop(tuple(source['cropPixels'])).convert('RGBA')
    with Image.open(root/'tmp/venue-verify-render'/f"{f['id']}.png") as render:
        drawing=render.convert('RGBA')
    if drawing.size!=plan.size: raise ValueError(f"{f['id']}: size {drawing.size} != {plan.size}")
    dark=Image.new('RGBA',plan.size,(17,24,32,255)); dark.alpha_composite(drawing)
    side=Image.new('RGB',(plan.width*2,plan.height),'white')
    side.paste(plan.convert('RGB'),(0,0)); side.paste(dark.convert('RGB'),(plan.width,0))
    side.save(out/f"{f['id']}-side-by-side.png",compress_level=4)
    side.thumbnail((1800,1100)); side.save(previews/f"{f['id']}-side-by-side.png")
    del side,dark
    drawing.putalpha(drawing.getchannel('A').point(lambda a: a//2))
    plan.alpha_composite(drawing)
    plan.convert('RGB').save(out/f"{f['id']}-overlay.png",compress_level=4)
    plan.thumbnail((1500,1000)); plan.save(previews/f"{f['id']}-overlay.png")
    print('Composed',f['id'],flush=True)
