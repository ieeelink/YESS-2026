import base64
from io import BytesIO
import xml.etree.ElementTree as ET
from PIL import Image, ImageOps, ImageEnhance

root = ET.parse('public/venue-maps/campus.svg').getroot()
image = next(item for item in root.iter() if item.tag.endswith('image'))
data = image.attrib['href'].split(',', 1)[1]
source = Image.open(BytesIO(base64.b64decode(data))).convert('RGB')
gray = ImageOps.grayscale(source)
dark = ImageOps.invert(gray)
dark = ImageEnhance.Brightness(dark).enhance(.82)
dark = ImageEnhance.Contrast(dark).enhance(1.28)
dark = dark.convert('RGB').rotate(-90, expand=True)
dark.thumbnail((900, 840))
dark.save('tmp/pdf-review/campus-dark-preview.png')
