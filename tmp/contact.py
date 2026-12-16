from PIL import Image, ImageDraw
from pathlib import Path

files = [Path('tmp/pdf-review') / f'plan-{i:02d}.png' for i in range(1, 18)]
files = [path for path in files if path.exists()]
thumbs = []
for path in files:
    image = Image.open(path).convert('RGB')
    image.thumbnail((250, 170))
    canvas = Image.new('RGB', (270, 205), '#e8edf4')
    canvas.paste(image, ((270 - image.width) // 2, 25))
    ImageDraw.Draw(canvas).text((8, 5), path.stem, fill='black')
    thumbs.append(canvas)
output = Image.new('RGB', (270 * 4, 205 * ((len(thumbs) + 3) // 4)), 'white')
for index, image in enumerate(thumbs):
    output.paste(image, ((index % 4) * 270, (index // 4) * 205))
output.save('tmp/pdf-review/contact.png')
