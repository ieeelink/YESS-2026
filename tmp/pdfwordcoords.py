import sys
sys.path.insert(0, 'tmp/pdf-tools')
import fitz
doc=fitz.open('docs/maps/A-BLOCK-combined_merged.pdf')
print('pages',len(doc))
for i in [5,13,14,15,16]:
    p=doc[i]
    print(i+1, p.rect, 'rotation',p.rotation)
    print([w[:5] for w in p.get_text('words') if any(k in w[4].upper() for k in ['H-101','H-102','H-103','K-02','D-07','E-11'])])
    print('rotated rect',p.rect*p.rotation_matrix)
    words=[w for w in p.get_text('words') if w[4] in ['D-07','E-11','H-101','K-02']]
    for w in words: print('transform',w[4],fitz.Rect(w[:4])*p.rotation_matrix,fitz.Rect(w[:4])*p.derotation_matrix)
    pix=p.get_pixmap(matrix=fitz.Matrix(.35,.35),alpha=False)
    print('pix',pix.width,pix.height)
    if i==15: print(p.get_svg_image()[:350])
    if i in [5,13,15,16]:
        print('markers',[(w[4],tuple(round(x,1) for x in (fitz.Rect(w[:4])*p.rotation_matrix).irect)) for w in p.get_text('words') if any(k in w[4].upper() for k in ['ENTRY','UP','DN','STAIR','PASSAGE'])][:45])
