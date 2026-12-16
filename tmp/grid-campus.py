from PIL import Image, ImageDraw, ImageFont
im = Image.open('tmp/pdf-review/campus-dark-preview.png').convert('RGB')
draw = ImageDraw.Draw(im, 'RGBA')
sx = im.width / 1448; sy = im.height / 1339.24
for x in range(0, 1500, 100):
    px = int(x * sx); draw.line((px, 0, px, im.height), fill=(70, 135, 255, 75), width=1); draw.text((px+2, 3), str(x), fill='#73a8ff')
for y in range(0, 1400, 100):
    py = int(y * sy); draw.line((0, py, im.width, py), fill=(70, 135, 255, 75), width=1); draw.text((3, py+2), str(y), fill='#73a8ff')
im.save('tmp/pdf-review/campus-grid.png')
