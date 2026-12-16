import pathlib,shutil,json,sys
source=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'tmp/venue-plan-final'); target=pathlib.Path('src/venues/data')
names=set(sys.argv[2].split(',')) if len(sys.argv)>2 else {'F-first','G-second','G-ground','H-ground','H-basement'}
assert all((source/(name+'.json')).is_file() and (target/'floors'/(name+'.json')).is_file() for name in names)
for name in names: shutil.copy2(source/(name+'.json'),target/'floors'/(name+'.json'))
old=json.loads((target/'washrooms.json').read_text()); new=json.loads((source/'washrooms.json').read_text())
assert all(w['floor'] in names for w in new)
merged=[w for w in old if w['floor'] not in names]+new
assert len(merged)==len(old) and len({w['id'] for w in merged})==len(merged)
(target/'washrooms.json').write_text(json.dumps(merged,indent=2)+'\n')
print('Applied final source corrections to',', '.join(sorted(names)))
