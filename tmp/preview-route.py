from PIL import Image, ImageDraw
image = Image.open('tmp/pdf-review/campus-dark-preview.png').convert('RGB')
points = [(124,337),(160,330),(250,330),(380,325),(460,360),(520,405),(560,430),(590,410)]
draw = ImageDraw.Draw(image)
draw.line(points, fill='#3787ff', width=10, joint='curve')
for x,y in points:
    draw.ellipse((x-6,y-6,x+6,y+6), fill='#3787ff', outline='white', width=2)
image.save('tmp/pdf-review/campus-route-preview.png')
