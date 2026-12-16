"""Record printed text labels for A/B coverage, without extracting geometry."""
import collections, json, re, sys
from pathlib import Path
sys.path.insert(0, 'tmp/pdf-tools')
import fitz

doc=fitz.open('docs/maps/A-BLOCK-combined_merged.pdf')
pattern=r'(?<![A-Za-z0-9])(?:[AB]-\d{3}(?:\([a-z]\)|[A-Z]\d*)?|A0307)(?![A-Za-z0-9])'
pages={}
for page,floor in [(0,'A-ground'),(0,'A-second'),(1,'B-first'),(2,'B-second'),(3,'B-ground'),(3,'B-basement')]:
    labels=collections.Counter(re.findall(pattern,doc[page].get_text(),re.I))
    if page==0: labels={k:v for k,v in labels.items() if (k=='A0307' or k.startswith('A-3')) == (floor=='A-second')}
    if page==3: labels={k:v for k,v in labels.items() if k.startswith('A-') == (floor=='B-basement')}
    pages[floor]=dict(sorted(labels.items()))
Path('src/venues/data/printed-labels.json').write_text(json.dumps(pages,indent=2)+'\n',encoding='utf-8')
