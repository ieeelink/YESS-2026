from PIL import Image
im = Image.open('tmp/pdf-review/campus-dark-preview.png')
im.crop((180, 80, 810, 560)).resize((1260, 960)).save('tmp/pdf-review/campus-core-zoom.png')
