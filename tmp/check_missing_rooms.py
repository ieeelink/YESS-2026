import json, re, sys
sys.path.insert(0, 'tmp/pdf-tools')
import fitz
pdf = fitz.open('docs/maps/A-BLOCK-combined_merged.pdf')
pattern = re.compile(r'([A-K])\s*-\s*(\d{2,4}[A-Z]?\d?[A-Z]?(?:\([A-Z]\))?)', re.I)
existing = {n['id'].upper() for n in json.load(open('src/data/venues/nodes.json')) if n['type'] == 'room'}
for page_no, page in enumerate(pdf, 1):
    matches = []
    for block in page.get_text('blocks'):
        for match in pattern.finditer(block[4]):
            code = f'{match.group(1).upper()}-{match.group(2).upper()}'
            if code not in matches:
                matches.append(code)
    print(page_no, 'existing-missing:', ', '.join(code for code in matches if code.upper() not in existing), '| all:', ', '.join(matches))
    if page_no in (1, 2, 8, 16):
        for block in page.get_text('blocks'):
            codes = {f'{m.group(1).upper()}-{m.group(2).upper()}' for m in pattern.finditer(block[4])}
            if codes.intersection({'A-50', 'A-21', 'E-150', 'D-50', 'C-003', 'C-004'}):
                print('  candidate context:', repr(block[4][:240]))
