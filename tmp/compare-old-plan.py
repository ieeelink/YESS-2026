import json, pathlib
a=pathlib.Path('tmp/venue-before-geometry/floors'); b=pathlib.Path('src/venues/data/floors')
ids={w['id'] for w in json.loads(pathlib.Path('src/venues/data/washrooms.json').read_text())}
for p in sorted(a.glob('[A-Z]-*.json')):
    f=json.loads(p.read_text());g=json.loads((b/p.name).read_text())
    old={r['id'] for k in ('rooms','toilets','facilities') for r in f[k]}
    new={r['id'] for k in ('rooms','toilets','facilities') for r in g[k]}|ids
    print(p.stem,', '.join(sorted(old-new)) or '—')
