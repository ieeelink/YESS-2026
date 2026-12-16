import pathlib, shutil
source=pathlib.Path('tmp/venue-plan-export'); target=pathlib.Path('src/venues/data')
floors=[p for p in source.glob('*.json') if p.stem[0].isupper() and '-' in p.stem]
assert len(floors)==23 and all((target/'floors'/p.name).exists() for p in floors)
for p in floors: shutil.copy2(p,target/'floors'/p.name)
for name in ('washrooms.json','plan-text.json'): shutil.copy2(source/name,target/name)
print('Applied',len(floors),'floor records and washroom data')
