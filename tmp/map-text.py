import sys
sys.path.insert(0, 'tmp/pdf-tools')
import fitz
page = fitz.open('docs/maps/YESS_Campus_Map_Original_Vector.pdf')[0]
for block in page.get_text('dict')['blocks']:
    if block.get('type') != 0:
        continue
    text = ' '.join(span['text'] for line in block.get('lines', []) for span in line['spans']).strip()
    if text:
        box = tuple(round(value, 1) for value in block['bbox'])
        print(f'{text} :: {box}')
