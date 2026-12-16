import re
import sys
sys.path.insert(0, 'tmp/pdf-tools')
import fitz
pdf = fitz.open('docs/maps/A-BLOCK-combined_merged.pdf')
pattern = re.compile(r'(?i)\b([A-K])\s*-?\s*(\d{2,4}[A-Z]?(?:\s*\([A-Z]\))?)\b')
for page_no, page in enumerate(pdf, 1):
    found = []
    for match in pattern.finditer(page.get_text()):
        code = re.sub(r'\s+', '', match.group(0)).upper()
        if code not in found:
            found.append(code)
    print(f'{page_no:02d}: {", ".join(found)}')
